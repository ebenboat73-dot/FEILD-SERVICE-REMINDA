import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Bug,
  Heart,
  Lightbulb,
  LogIn,
  LogOut,
  MessageCircle,
  MessageSquareHeart,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  addFeedbackComment,
  CommunityFeedbackComment,
  CommunityFeedbackPost,
  createFeedbackPost,
  deleteFeedbackComment,
  deleteFeedbackPost,
  FEEDBACK_LIMITS,
  FeedbackFilterKind,
  FeedbackPostKind,
  fetchUserLikesForPosts,
  subscribeToFeedbackComments,
  subscribeToFeedbackPosts,
  toggleFeedbackLike,
} from '../services/feedbackService';
import { Modal } from './Modal';

interface CommunityFeedbackSectionProps {
  onReportProblem: () => void;
  showToast: (msg: string) => void;
}

function formatRelativeTime(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getDefaultDisplayName(user: User | null): string {
  if (!user) return '';
  if (user.displayName?.trim()) {
    return user.displayName.trim().slice(0, FEEDBACK_LIMITS.AUTHOR_NAME_MAX);
  }
  return 'Community Member';
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('quota exceeded');
}

interface CommentsThreadProps {
  postId: string;
  user: User | null;
  onRequireSignIn: () => void;
  showToast: (msg: string) => void;
}

const CommentsThread: React.FC<CommentsThreadProps> = ({
  postId,
  user,
  onRequireSignIn,
  showToast,
}) => {
  const [comments, setComments] = useState<CommunityFeedbackComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setErrorMsg(null);
    const unsubscribe = subscribeToFeedbackComments(
      postId,
      (items) => {
        setComments(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setErrorMsg(
          isQuotaError(err)
            ? 'Daily shared feedback quota reached. Please try again tomorrow.'
            : 'Could not load comments right now.'
        );
      }
    );
    return unsubscribe;
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    const text = draft.trim();
    if (!text) return;
    setSubmitting(true);
    try {
      await addFeedbackComment({
        postId,
        authorId: user.uid,
        authorName: getDefaultDisplayName(user),
        message: text,
      });
      setDraft('');
      showToast('Comment posted.');
    } catch (err) {
      showToast(
        isQuotaError(err)
          ? 'Daily feedback quota reached. Please try again tomorrow.'
          : 'Could not post comment right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await deleteFeedbackComment({ postId, commentId });
      showToast('Comment removed.');
    } catch {
      showToast('Could not remove comment.');
    }
  };

  return (
    <div className="pt-2.5 mt-1 border-t border-outline-variant flex flex-col gap-2.5">
      {loading ? (
        <p className="font-label text-label-sm text-on-surface-variant">Loading comments...</p>
      ) : errorMsg ? (
        <p className="font-label text-label-sm text-error">{errorMsg}</p>
      ) : comments.length === 0 ? (
        <p className="font-label text-label-sm text-on-surface-variant">
          No comments yet. Start the conversation!
        </p>
      ) : (
        <ul className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-0.5">
          {comments.map((comment) => {
            const isOwn = user?.uid === comment.authorId;
            return (
              <li
                key={comment.id}
                className="bg-surface-container-low rounded-md px-3 py-2 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-on-surface">
                    <span>{comment.authorName}</span>
                    <span className="text-on-surface-variant font-normal">
                      {' · '}
                      {formatRelativeTime(comment.createdAtMs)}
                    </span>
                  </p>
                  <p className="font-body text-body-md text-on-surface text-pretty mt-0.5 break-words">
                    {comment.message}
                  </p>
                </div>
                {isOwn && (
                  <button
                    type="button"
                    aria-label="Delete comment"
                    onClick={() => handleDelete(comment.id)}
                    className="p-1 rounded-sm text-on-surface-variant hover:text-error shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          maxLength={FEEDBACK_LIMITS.COMMENT_MESSAGE_MAX}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={user ? 'Write a comment...' : 'Sign in to write a comment...'}
          className="flex-1 min-w-0 min-h-[38px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface placeholder:text-on-surface-variant"
        />
        <button
          type="submit"
          disabled={submitting || (Boolean(user) && draft.trim().length === 0)}
          aria-label="Post comment"
          className="inline-flex items-center justify-center min-h-[38px] px-3 rounded-md bg-secondary text-on-secondary font-label text-label-sm hover:opacity-95 transition-opacity disabled:opacity-45 shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

export const CommunityFeedbackSection: React.FC<CommunityFeedbackSectionProps> = ({
  onReportProblem,
  showToast,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [posts, setPosts] = useState<CommunityFeedbackPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FeedbackFilterKind>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'popular'>('recent');

  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());
  const [expandedPostIds, setExpandedPostIds] = useState<Set<string>>(new Set());

  // Compose modal state
  const [composeKind, setComposeKind] = useState<FeedbackPostKind | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setAuthorName((prev) => prev || getDefaultDisplayName(nextUser));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    setLoadingPosts(true);
    setFeedError(null);
    const unsub = subscribeToFeedbackPosts(
      filter,
      (items) => {
        setPosts(items);
        setLoadingPosts(false);
      },
      (err) => {
        setLoadingPosts(false);
        setFeedError(
          isQuotaError(err)
            ? 'Daily shared feedback limit reached. Quota resets tomorrow (midnight Pacific).'
            : 'Unable to load community feedback right now. You may be offline.'
        );
      }
    );
    return unsub;
  }, [filter]);

  const userId = user?.uid ?? '';
  const postIdsKey = useMemo(() => posts.map((p) => p.id).join(','), [posts]);

  useEffect(() => {
    if (!userId || !postIdsKey) {
      setLikedPostIds(new Set());
      return;
    }
    let cancelled = false;
    fetchUserLikesForPosts(postIdsKey.split(','), userId).then((liked) => {
      if (!cancelled) setLikedPostIds(liked);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, postIdsKey]);

  const sortedPosts = useMemo(() => {
    const copy = [...posts];
    if (sortBy === 'popular') {
      copy.sort(
        (a, b) =>
          b.likesCount - a.likesCount ||
          b.commentsCount - a.commentsCount ||
          b.createdAtMs - a.createdAtMs
      );
    } else {
      copy.sort((a, b) => b.createdAtMs - a.createdAtMs);
    }
    return copy;
  }, [posts, sortBy]);

  const stats = useMemo(() => {
    const reviews = posts.filter((p) => p.kind === 'review' && p.rating > 0);
    const suggestions = posts.filter((p) => p.kind === 'suggestion');
    const avgRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : 0;
    return { reviewCount: reviews.length, suggestionCount: suggestions.length, avgRating };
  }, [posts]);

  const handleSignIn = async (): Promise<User | null> => {
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthorName(getDefaultDisplayName(cred.user));
      showToast('Signed in to share feedback.');
      return cred.user;
    } catch {
      showToast('Sign-in was cancelled or blocked.');
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setLikedPostIds(new Set());
      showToast('Signed out from feedback board.');
    } catch {
      showToast('Could not sign out.');
    }
  };

  const openCompose = (kind: FeedbackPostKind) => {
    setComposeKind(kind);
    setRating(5);
    setMessage('');
    if (user && !authorName) {
      setAuthorName(getDefaultDisplayName(user));
    }
  };

  const handleComposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeKind) return;
    let activeUser = user;
    if (!activeUser) {
      activeUser = await handleSignIn();
      if (!activeUser) return;
    }
    const trimmed = message.trim();
    if (trimmed.length < FEEDBACK_LIMITS.POST_MESSAGE_MIN) {
      showToast(`Please write at least ${FEEDBACK_LIMITS.POST_MESSAGE_MIN} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      await createFeedbackPost({
        authorId: activeUser.uid,
        authorName: authorName.trim() || getDefaultDisplayName(activeUser),
        kind: composeKind,
        rating: composeKind === 'review' ? rating : 0,
        message: trimmed,
      });
      setComposeKind(null);
      setMessage('');
      showToast(
        composeKind === 'review' ? 'Thank you! Review posted.' : 'Thank you! Suggestion posted.'
      );
    } catch (err) {
      showToast(
        isQuotaError(err)
          ? 'Daily feedback quota reached. Please try again tomorrow.'
          : 'Could not publish your feedback right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (post: CommunityFeedbackPost) => {
    let activeUser = user;
    if (!activeUser) {
      activeUser = await handleSignIn();
      if (!activeUser) return;
    }
    if (likingIds.has(post.id)) return;

    const currentlyLiked = likedPostIds.has(post.id);
    setLikingIds((prev) => new Set(prev).add(post.id));
    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(post.id);
      else next.add(post.id);
      return next;
    });

    try {
      await toggleFeedbackLike({
        postId: post.id,
        userId: activeUser.uid,
        currentlyLiked,
      });
    } catch (err) {
      // Revert optimistic like state on error
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      showToast(
        isQuotaError(err)
          ? 'Daily feedback quota reached. Please try again tomorrow.'
          : 'Could not update like right now.'
      );
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(post.id);
        return next;
      });
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteFeedbackPost(postId);
      setExpandedPostIds((prev) => {
        const next = new Set(prev);
        next.delete(postId);
        return next;
      });
      showToast('Post removed.');
    } catch {
      showToast('Could not remove post.');
    }
  };

  const toggleExpandComments = (postId: string) => {
    setExpandedPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  return (
    <section aria-labelledby="feedback-heading" className="flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 id="feedback-heading" className="font-label text-label-md text-on-surface-variant">
          Feedback &amp; Community Reviews
        </h2>
        {user ? (
          <div className="flex items-center gap-2">
            <span className="font-label text-label-sm text-on-surface-variant truncate max-w-[150px]">
              {getDefaultDisplayName(user)}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 font-label text-label-sm text-secondary hover:underline"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="inline-flex items-center gap-1 font-label text-label-sm text-secondary hover:underline disabled:opacity-50"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{signingIn ? 'Signing in...' : 'Sign in to post & like'}</span>
          </button>
        )}
      </div>

      {/* Summary & Action Card */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1 bg-tertiary-container text-on-tertiary-container px-2.5 py-1 rounded-md">
              <Star className="w-4 h-4 fill-primary text-primary" />
              <span className="font-title text-title-md tabular-nums">
                {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : '—'}
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant tabular-nums">
              {stats.reviewCount} {stats.reviewCount === 1 ? 'review' : 'reviews'} ·{' '}
              {stats.suggestionCount} {stats.suggestionCount === 1 ? 'suggestion' : 'suggestions'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => openCompose('review')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
          >
            <MessageSquareHeart className="w-4 h-4 shrink-0" />
            <span>Write a Review</span>
          </button>
          <button
            type="button"
            onClick={() => openCompose('suggestion')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity"
          >
            <Lightbulb className="w-4 h-4 shrink-0" />
            <span>Suggest Feature</span>
          </button>
          <button
            type="button"
            onClick={onReportProblem}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-surface-container-low text-on-surface border border-outline-variant font-label text-label-md hover:bg-surface-container transition-colors"
          >
            <Bug className="w-4 h-4 shrink-0" />
            <span>Report Problem</span>
          </button>
        </div>
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded-md">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'review', label: 'Reviews' },
              { id: 'suggestion', label: 'Suggestions' },
            ] as { id: FeedbackFilterKind; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'recent' | 'popular')}
          aria-label="Sort feedback"
          className="rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-sm py-1.5 pl-2.5 pr-6 cursor-pointer"
        >
          <option value="recent">Most recent</option>
          <option value="popular">Most liked</option>
        </select>
      </div>

      {/* Shared Community Feed */}
      {loadingPosts ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md text-center">
          <p className="font-body text-body-md text-on-surface-variant">
            Loading community reviews &amp; suggestions...
          </p>
        </div>
      ) : feedError ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md text-center">
          <p className="font-body text-body-md text-on-surface-variant">{feedError}</p>
        </div>
      ) : sortedPosts.length === 0 ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg text-center flex flex-col items-center gap-2">
          <p className="font-body text-body-md text-on-surface-variant">
            {filter === 'review'
              ? 'No reviews yet. Be the first to share your experience!'
              : filter === 'suggestion'
                ? 'No suggestions yet. Share an idea to improve the app!'
                : 'No reviews or suggestions yet. Be the first to post!'}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {sortedPosts.map((post) => {
            const isLiked = likedPostIds.has(post.id);
            const isExpanded = expandedPostIds.has(post.id);
            const isOwn = user?.uid === post.authorId;
            const initial = (post.authorName.trim()[0] ?? 'A').toUpperCase();
            return (
              <li
                key={post.id}
                className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full inline-flex items-center justify-center font-label text-label-md shrink-0 ${
                        post.kind === 'review'
                          ? 'bg-primary-container text-on-primary-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-on-surface truncate leading-tight">
                        {post.authorName}
                      </p>
                      <p className="font-label text-label-sm text-on-surface-variant">
                        {post.kind === 'review' ? 'Review' : 'Suggestion'} ·{' '}
                        {formatRelativeTime(post.createdAtMs)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {post.kind === 'review' && (
                      <div
                        className="inline-flex items-center gap-0.5"
                        aria-label={`${post.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= post.rating ? 'fill-primary text-primary' : 'text-outline-variant'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    {isOwn && (
                      <button
                        type="button"
                        aria-label="Delete your post"
                        onClick={() => handleDeletePost(post.id)}
                        className="p-1 rounded-sm text-on-surface-variant hover:text-error"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="font-body text-body-md text-on-surface text-pretty break-words">
                  {post.message}
                </p>

                <div className="flex items-center gap-4 pt-1">
                  <button
                    type="button"
                    disabled={likingIds.has(post.id)}
                    onClick={() => handleToggleLike(post)}
                    aria-pressed={isLiked}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-label text-label-sm transition-colors ${
                      isLiked
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-primary text-primary' : ''}`} />
                    <span className="tabular-nums">{post.likesCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleExpandComments(post.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-label text-label-sm transition-colors ${
                      isExpanded
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="tabular-nums">
                      {post.commentsCount} {post.commentsCount === 1 ? 'comment' : 'comments'}
                    </span>
                  </button>
                </div>

                {isExpanded && (
                  <CommentsThread
                    postId={post.id}
                    user={user}
                    onRequireSignIn={() => void handleSignIn()}
                    showToast={showToast}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Compose Review / Suggestion Modal */}
      <Modal
        open={Boolean(composeKind)}
        onClose={() => setComposeKind(null)}
        title={composeKind === 'review' ? 'Write a Review' : 'Suggest a Feature'}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleComposeSubmit} className="flex flex-col gap-gutter-md">
          {!user && (
            <p className="font-label text-label-sm text-on-tertiary-container bg-tertiary-container/70 rounded-md px-3 py-2">
              You&apos;ll be asked to sign in with Google when you submit. Only your chosen display
              name is shown publicly.
            </p>
          )}

          {composeKind === 'review' && (
            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  aria-label={`Rate ${num} star${num === 1 ? '' : 's'}`}
                  onClick={() => setRating(num)}
                  className="p-1.5 rounded-md hover:bg-surface-container-low transition-colors"
                >
                  <Star
                    className={`w-7 h-7 ${
                      num <= rating ? 'fill-primary text-primary' : 'text-outline-variant'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Display name</span>
            <input
              type="text"
              maxLength={FEEDBACK_LIMITS.AUTHOR_NAME_MAX}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="e.g. Samuel"
              className="w-full min-h-[42px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="flex items-center justify-between font-label text-label-md text-on-surface">
              <span>{composeKind === 'review' ? 'Your review *' : 'Your suggestion *'}</span>
              <span className="text-label-sm text-on-surface-variant tabular-nums">
                {message.length}/{FEEDBACK_LIMITS.POST_MESSAGE_MAX}
              </span>
            </span>
            <textarea
              rows={4}
              required
              minLength={FEEDBACK_LIMITS.POST_MESSAGE_MIN}
              maxLength={FEEDBACK_LIMITS.POST_MESSAGE_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                composeKind === 'review'
                  ? 'Share how the app helps your ministry...'
                  : 'Describe an idea or improvement you would love to see...'
              }
              className="w-full px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity disabled:opacity-50"
          >
            {submitting
              ? 'Posting...'
              : composeKind === 'review'
                ? 'Post Review'
                : 'Post Suggestion'}
          </button>
        </form>
      </Modal>
    </section>
  );
};
