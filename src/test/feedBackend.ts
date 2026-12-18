import { seedFriendsBackend, type FakeUser } from './friendsBackend';

// Stand-in for the post RPCs (the real rules live in SQL and pgTAP): it keeps likes, comments and
// created posts so UI flows can be exercised end to end. Like the friends fake, it is naive on purpose:
// get_feed returns EVERY post it was given, so a test can prove the client never invents visibility.
export type FakePost = {
  post_id: string;
  author_id: string;
  author_handle: string;
  venue_name?: string | null;
  night_date?: string | null;
  caption?: string | null;
  has_photo?: boolean;
  visible_from?: string;
  expires_at?: string;
  like_count?: number;
  comment_count?: number;
  liked_by_me?: boolean;
  is_mine?: boolean;
};

export type FakeLiker = { user_id: string; handle: string; liked_at: string };

export type FakeComment = {
  comment_id: string;
  user_id: string;
  handle: string;
  text: string;
  created_at: string;
  is_mine?: boolean;
  can_delete?: boolean;
};

// What get_profile_summary answers for one person (null counters = not visible to the caller).
export type FakeSummary = {
  handle?: string;
  age_band?: string | null;
  gender?: string | null;
  is_creator?: boolean;
  followers_count?: number | null;
  following_count?: number | null;
  posts_count?: number | null;
  is_me?: boolean;
  follow_state?: 'none' | 'pending' | 'accepted';
};

const summaryRow = (summary: FakeSummary) => ({
  handle: 'volpe.viola',
  age_band: '25-34',
  gender: 'female',
  is_creator: false,
  followers_count: null,
  following_count: null,
  posts_count: null,
  is_me: false,
  follow_state: 'none',
  ...summary,
});

type Options = {
  posts?: FakePost[];
  // by user id: what get_profile_summary and get_user_posts return for that person
  summaries?: Record<string, FakeSummary>;
  userPosts?: Record<string, FakePost[]>;
  stories?: { user_id: string; handle: string; latest_post_at: string }[];
  storyPosts?: Record<string, FakePost[]>;
  target?: { room_id?: string | null; venue_name?: string; night_date?: string | null } | null;
  comments?: FakeComment[];
  // by post id: what get_post_likers answers (the real rule, author only, lives in SQL)
  likers?: Record<string, FakeLiker[]>;
  // what get_my_activity ("Novità") answers
  activity?: Record<string, unknown>[];
  users?: FakeUser[];
  accepted?: string[];
  // people who follow me (accepted): follows_me in search results
  followers?: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

export const postRow = (post: FakePost) => ({
  venue_name: 'Arena Club',
  night_date: '2026-11-08',
  caption: null,
  has_photo: false,
  visible_from: new Date(Date.now() - 3_600_000).toISOString(),
  expires_at: new Date(Date.now() + 6.5 * DAY_MS).toISOString(),
  like_count: 0,
  comment_count: 0,
  liked_by_me: false,
  is_mine: false,
  ...post,
});

const commentRow = (comment: FakeComment) => ({ is_mine: false, can_delete: false, ...comment });

export function seedFeedBackend(options: Options = {}) {
  const posts = (options.posts ?? []).map(postRow);
  const comments = [...(options.comments ?? [])];
  const created: {
    caption: string | null;
    photoPath: string | null;
    chatPhotoPath: string | null;
    tagged?: string[] | null;
    audience?: string | null;
  }[] = [];
  const findPost = (args: unknown) =>
    posts.find((p) => p.post_id === (args as { p_post_id: string }).p_post_id);
  seedFriendsBackend(
    { users: options.users ?? [], accepted: options.accepted, followers: options.followers },
    {
      get_feed: () => posts,
      get_my_activity: options.activity ?? [],
      get_post: (args: unknown) => posts.filter((p) => p === findPost(args)),
      get_post_likers: (args: unknown) =>
        options.likers?.[(args as { p_post_id: string }).p_post_id] ?? [],
      get_profile_summary: (args: unknown) => {
        const summary = options.summaries?.[(args as { p_user_id: string }).p_user_id];
        return summary ? [summaryRow(summary)] : [];
      },
      get_user_posts: (args: unknown) =>
        (options.userPosts?.[(args as { p_user_id: string }).p_user_id] ?? []).map(postRow),
      get_stories: options.stories ?? [],
      get_story_posts: (args: unknown) =>
        (options.storyPosts?.[(args as { p_user_id: string }).p_user_id] ?? []).map(postRow),
      get_post_target: () =>
        options.target
          ? [
              {
                night_id: 'n1',
                event_id: null,
                venue_name: 'Arena Club',
                night_date: '2026-11-08',
                room_id: null,
                ...options.target,
              },
            ]
          : [],
      set_post_like: (args: unknown) => {
        const post = findPost(args);
        const liked = (args as { p_liked: boolean }).p_liked;
        if (post && post.liked_by_me !== liked) {
          post.liked_by_me = liked;
          post.like_count += liked ? 1 : -1;
        }
        return [{ like_count: post?.like_count ?? 0, liked_by_me: liked }];
      },
      get_post_comments: () => comments.map(commentRow),
      add_post_comment: (args: unknown) => {
        const { p_text } = args as { p_text: string };
        const id = `c-new-${comments.length + 1}`;
        const createdAt = new Date().toISOString();
        comments.unshift({
          comment_id: id,
          user_id: 'user-1',
          handle: 'lince.rosso',
          text: p_text,
          created_at: createdAt,
          is_mine: true,
          can_delete: true,
        });
        return [{ comment_id: id, created_at: createdAt }];
      },
      create_post: (args: unknown) => {
        const a = args as {
          p_caption: string | null;
          p_photo_path: string | null;
          p_chat_photo_path: string | null;
          p_tagged?: string[] | null;
          p_audience?: string | null;
        };
        created.push({
          caption: a.p_caption,
          photoPath: a.p_photo_path,
          chatPhotoPath: a.p_chat_photo_path,
          ...(a.p_tagged ? { tagged: a.p_tagged } : {}),
          ...(a.p_audience ? { audience: a.p_audience } : {}),
        });
        return [
          {
            post_id: 'p-new',
            visible_from: new Date().toISOString(),
            expires_at: new Date(Date.now() + 7 * DAY_MS).toISOString(),
          },
        ];
      },
    },
  );
  return { posts, comments, created };
}
