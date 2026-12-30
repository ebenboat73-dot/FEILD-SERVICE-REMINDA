import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type FeedbackPostKind = 'review' | 'suggestion';
export type FeedbackFilterKind = 'all' | FeedbackPostKind;

// Volumetric limits synchronized verbatim with firebase-blueprint.json and firestore.rules
export const FEEDBACK_LIMITS = {
  AUTHOR_NAME_MIN: 1,
  AUTHOR_NAME_MAX: 50,
  POST_MESSAGE_MIN: 3,
  POST_MESSAGE_MAX: 1000,
  COMMENT_MESSAGE_MIN: 1,
  COMMENT_MESSAGE_MAX: 500,
  POSTS_QUERY_LIMIT: 40,
  COMMENTS_QUERY_LIMIT: 40,
} as const;

export interface CommunityFeedbackPost {
  id: string;
  authorId: string;
  authorName: string;
  kind: FeedbackPostKind;
  rating: number; // 1..5 for reviews, 0 for suggestions
  message: string;
  likesCount: number;
  commentsCount: number;
  lastCommentId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CommunityFeedbackComment {
  id: string;
  authorId: string;
  authorName: string;
  message: string;
  createdAtMs: number;
}

const POSTS_COLLECTION = 'feedbackPosts';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  return cleaned.slice(0, FEEDBACK_LIMITS.AUTHOR_NAME_MAX) || 'Anonymous';
}

export function subscribeToFeedbackPosts(
  filter: FeedbackFilterKind,
  onPosts: (posts: CommunityFeedbackPost[]) => void,
  onError: (err: unknown) => void
): () => void {
  const colRef = collection(db, POSTS_COLLECTION);
  const q =
    filter === 'all'
      ? query(
          colRef,
          where('kind', 'in', ['review', 'suggestion']),
          limit(FEEDBACK_LIMITS.POSTS_QUERY_LIMIT)
        )
      : query(
          colRef,
          where('kind', '==', filter),
          limit(FEEDBACK_LIMITS.POSTS_QUERY_LIMIT)
        );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CommunityFeedbackPost[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Anonymous'),
          kind: d.kind === 'suggestion' ? 'suggestion' : 'review',
          rating: Number(d.rating ?? 0),
          message: String(d.message ?? ''),
          likesCount: Math.max(0, Number(d.likesCount ?? 0)),
          commentsCount: Math.max(0, Number(d.commentsCount ?? 0)),
          lastCommentId: String(d.lastCommentId ?? ''),
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        };
      });
      onPosts(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, POSTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function fetchUserLikesForPosts(
  postIds: string[],
  userId: string
): Promise<Set<string>> {
  const liked = new Set<string>();
  if (!userId || postIds.length === 0) return liked;

  const checks = await Promise.allSettled(
    postIds.map(async (postId) => {
      const path = `${POSTS_COLLECTION}/${postId}/likes/${userId}`;
      try {
        const snap = await getDoc(doc(db, POSTS_COLLECTION, postId, 'likes', userId));
        return snap.exists() ? postId : null;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    })
  );

  for (const res of checks) {
    if (res.status === 'fulfilled' && res.value) {
      liked.add(res.value);
    }
  }
  return liked;
}

export async function createFeedbackPost(input: {
  authorId: string;
  authorName: string;
  kind: FeedbackPostKind;
  rating: number;
  message: string;
}): Promise<string> {
  const authorName = sanitizeDisplayName(input.authorName);
  const message = input.message.trim().slice(0, FEEDBACK_LIMITS.POST_MESSAGE_MAX);
  if (message.length < FEEDBACK_LIMITS.POST_MESSAGE_MIN) {
    throw new Error(`Please write at least ${FEEDBACK_LIMITS.POST_MESSAGE_MIN} characters.`);
  }
  const rating =
    input.kind === 'review' ? Math.min(5, Math.max(1, Math.round(input.rating || 5))) : 0;

  const postRef = doc(collection(db, POSTS_COLLECTION));
  const path = `${POSTS_COLLECTION}/${postRef.id}`;
  const batch = writeBatch(db);
  batch.set(postRef, {
    authorId: input.authorId,
    authorName,
    kind: input.kind,
    rating,
    message,
    likesCount: 0,
    commentsCount: 0,
    lastCommentId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return postRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFeedbackPost(postId: string): Promise<void> {
  const path = `${POSTS_COLLECTION}/${postId}`;
  try {
    await deleteDoc(doc(db, POSTS_COLLECTION, postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleFeedbackLike(input: {
  postId: string;
  userId: string;
  currentlyLiked: boolean;
}): Promise<void> {
  const postRef = doc(db, POSTS_COLLECTION, input.postId);
  const likeRef = doc(db, POSTS_COLLECTION, input.postId, 'likes', input.userId);
  const path = `${POSTS_COLLECTION}/${input.postId}/likes/${input.userId}`;
  const batch = writeBatch(db);

  if (input.currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(likeRef, {
      userId: input.userId,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToFeedbackComments(
  postId: string,
  onComments: (comments: CommunityFeedbackComment[]) => void,
  onError: (err: unknown) => void
): () => void {
  const path = `${POSTS_COLLECTION}/${postId}/comments`;
  const q = query(
    collection(db, POSTS_COLLECTION, postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(FEEDBACK_LIMITS.COMMENTS_QUERY_LIMIT)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CommunityFeedbackComment[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Anonymous'),
          message: String(d.message ?? ''),
          createdAtMs: toMillis(d.createdAt),
        };
      });
      onComments(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function addFeedbackComment(input: {
  postId: string;
  authorId: string;
  authorName: string;
  message: string;
}): Promise<string> {
  const authorName = sanitizeDisplayName(input.authorName);
  const message = input.message.trim().slice(0, FEEDBACK_LIMITS.COMMENT_MESSAGE_MAX);
  if (message.length < FEEDBACK_LIMITS.COMMENT_MESSAGE_MIN) {
    throw new Error('Please write a comment before posting.');
  }

  const postRef = doc(db, POSTS_COLLECTION, input.postId);
  const commentRef = doc(collection(db, POSTS_COLLECTION, input.postId, 'comments'));
  const path = `${POSTS_COLLECTION}/${input.postId}/comments/${commentRef.id}`;

  const batch = writeBatch(db);
  batch.set(commentRef, {
    authorId: input.authorId,
    authorName,
    message,
    createdAt: serverTimestamp(),
  });
  batch.update(postRef, {
    commentsCount: increment(1),
    lastCommentId: commentRef.id,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return commentRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFeedbackComment(input: {
  postId: string;
  commentId: string;
}): Promise<void> {
  const postRef = doc(db, POSTS_COLLECTION, input.postId);
  const commentRef = doc(db, POSTS_COLLECTION, input.postId, 'comments', input.commentId);
  const path = `${POSTS_COLLECTION}/${input.postId}/comments/${input.commentId}`;

  const batch = writeBatch(db);
  batch.delete(commentRef);
  batch.update(postRef, {
    commentsCount: increment(-1),
    lastCommentId: input.commentId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
