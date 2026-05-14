export interface User {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  emoji: string | null
  name_color: string | null
  profile_color: string | null
  is_guest: boolean
  created_at: string
}

export interface Room {
  id: string
  name: string
  slug: string
  description: string | null
  avatar_url: string | null
  owner_id: string
  owner: User | null
  is_active: boolean
  has_password: boolean
  created_at: string
  share_url: string | null
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export interface RoomListResponse {
  rooms: Room[]
  total: number
}

export interface Participant {
  user_id: string
  display_name: string
  avatar_url: string | null
  emoji?: string | null
  name_color?: string | null
  profile_color?: string | null
  stream?: MediaStream
  is_speaking?: boolean
}

export type ViewMode = 'gallery' | 'speaker'
