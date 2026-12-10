export interface ProfileFields {
  displayName: string | null;
}

// GET /api/profile/:name. profile is null until the user edits it once
export interface ProfileResponse {
  name: string;
  premium: boolean;
  avatarUrl: string | null;
  profile: ProfileFields | null;
}

export type UpdateProfilePayload = Partial<ProfileFields>;

export interface Person {
  name: string;
  displayName: string | null;
  avatarUrl: string | null;
}

// GET /api/profile/:name/follows
export interface FollowsResponse {
  followingCount: number;
  followerCount: number;
  following: Person[];
  followers: Person[];
}
