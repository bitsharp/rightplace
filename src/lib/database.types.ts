export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_message_likes: {
        Row: {
          created_at: string;
          message_id: string;
          room_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          message_id: string;
          room_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          message_id?: string;
          room_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_message_likes_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'chat_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_message_likes_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'chat_rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_message_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_message_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_messages: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          photo_path: string | null;
          replied: boolean;
          reply_to_id: string | null;
          room_id: string;
          text: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          photo_path?: string | null;
          replied?: boolean;
          reply_to_id?: string | null;
          room_id: string;
          text?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          photo_path?: string | null;
          replied?: boolean;
          reply_to_id?: string | null;
          room_id?: string;
          text?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'chat_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_messages_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'chat_rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_messages_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_messages_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_rooms: {
        Row: {
          created_at: string;
          event_id: string | null;
          expires_at: string;
          id: string;
          night_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id?: string | null;
          expires_at: string;
          id?: string;
          night_id?: string | null;
        };
        Update: {
          created_at?: string;
          event_id?: string | null;
          expires_at?: string;
          id?: string;
          night_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_rooms_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: true;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_rooms_night_id_fkey';
            columns: ['night_id'];
            isOneToOne: true;
            referencedRelation: 'nights';
            referencedColumns: ['id'];
          },
        ];
      };
      cities: {
        Row: {
          center: unknown;
          country: string;
          created_at: string;
          default_zoom: number;
          id: string;
          is_active: boolean;
          name: string;
          places_areas: string[];
          places_radius_m: number;
          slug: string;
          taxi_phone: string | null;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          center: unknown;
          country: string;
          created_at?: string;
          default_zoom?: number;
          id?: string;
          is_active?: boolean;
          name: string;
          places_areas?: string[];
          places_radius_m?: number;
          slug: string;
          taxi_phone?: string | null;
          timezone: string;
        };
        Update: {
          center?: unknown;
          country?: string;
          created_at?: string;
          default_zoom?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          places_areas?: string[];
          places_radius_m?: number;
          slug?: string;
          taxi_phone?: string | null;
          timezone?: string;
        };
        Relationships: [];
      };
      contact_hashes_tmp: {
        Row: {
          created_at: string;
          hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          hash: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          hash?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'contact_hashes_tmp_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'contact_hashes_tmp_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      declarations: {
        Row: {
          created_at: string;
          event_id: string | null;
          expires_at: string;
          id: string;
          intent: string;
          night_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id?: string | null;
          expires_at: string;
          id?: string;
          intent: string;
          night_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string | null;
          expires_at?: string;
          id?: string;
          intent?: string;
          night_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'declarations_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'declarations_night_id_fkey';
            columns: ['night_id'];
            isOneToOne: false;
            referencedRelation: 'nights';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'declarations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'declarations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_messages: {
        Row: {
          created_at: string;
          id: string;
          replied: boolean;
          reply_to_id: string | null;
          sender_id: string;
          text: string;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          replied?: boolean;
          reply_to_id?: string | null;
          sender_id: string;
          text: string;
          thread_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          replied?: boolean;
          reply_to_id?: string | null;
          sender_id?: string;
          text?: string;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'dm_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_messages_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_messages_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_messages_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'dm_threads';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_reads: {
        Row: {
          last_read_at: string;
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_read_at: string;
          thread_id: string;
          user_id: string;
        };
        Update: {
          last_read_at?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_reads_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'dm_threads';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_reads_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_reads_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_threads: {
        Row: {
          created_at: string;
          id: string;
          last_message_at: string | null;
          user_a: string;
          user_b: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_message_at?: string | null;
          user_a: string;
          user_b: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_message_at?: string | null;
          user_a?: string;
          user_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_threads_user_a_fkey';
            columns: ['user_a'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_threads_user_a_fkey';
            columns: ['user_a'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_threads_user_b_fkey';
            columns: ['user_b'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_threads_user_b_fkey';
            columns: ['user_b'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          cancelled_at: string | null;
          created_at: string;
          creator_id: string;
          description: string | null;
          ends_at: string;
          id: string;
          is_sponsored: boolean;
          name: string;
          sponsored_until: string | null;
          starts_at: string;
          target_age_bands: string[];
          target_genders: string[];
          updated_at: string;
          venue_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancelled_at?: string | null;
          created_at?: string;
          creator_id: string;
          description?: string | null;
          ends_at: string;
          id?: string;
          is_sponsored?: boolean;
          name: string;
          sponsored_until?: string | null;
          starts_at: string;
          target_age_bands?: string[];
          target_genders?: string[];
          updated_at?: string;
          venue_id: string;
        };
        Update: {
          cancelled_at?: string | null;
          created_at?: string;
          creator_id?: string;
          description?: string | null;
          ends_at?: string;
          id?: string;
          is_sponsored?: boolean;
          name?: string;
          sponsored_until?: string | null;
          starts_at?: string;
          target_age_bands?: string[];
          target_genders?: string[];
          updated_at?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'events_creator_id_fkey';
            columns: ['creator_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_creator_id_fkey';
            columns: ['creator_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      feedback: {
        Row: {
          app_version: string | null;
          comment: string;
          created_at: string;
          id: string;
          locale: string | null;
          platform: string;
          rating: number;
          screen: string;
          screenshot_path: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          comment?: string;
          created_at?: string;
          id?: string;
          locale?: string | null;
          platform: string;
          rating: number;
          screen: string;
          screenshot_path?: string | null;
          user_id: string;
        };
        Update: {
          app_version?: string | null;
          comment?: string;
          created_at?: string;
          id?: string;
          locale?: string | null;
          platform?: string;
          rating?: number;
          screen?: string;
          screenshot_path?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'feedback_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'feedback_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      follows: {
        Row: {
          created_at: string;
          followee_id: string;
          follower_id: string;
          responded_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          followee_id: string;
          follower_id: string;
          responded_at?: string | null;
          status?: string;
        };
        Update: {
          created_at?: string;
          followee_id?: string;
          follower_id?: string;
          responded_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'follows_followee_id_fkey';
            columns: ['followee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_followee_id_fkey';
            columns: ['followee_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_follower_id_fkey';
            columns: ['follower_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_follower_id_fkey';
            columns: ['follower_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      map_pings: {
        Row: {
          created_at: string;
          id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'map_pings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'map_pings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      night_hour_stats: {
        Row: {
          avg_declared: number;
          hour: number;
          samples: number;
          updated_at: string;
          venue_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          avg_declared: number;
          hour: number;
          samples: number;
          updated_at?: string;
          venue_id: string;
          weekday: number;
        };
        Update: {
          avg_declared?: number;
          hour?: number;
          samples?: number;
          updated_at?: string;
          venue_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'night_hour_stats_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      nights: {
        Row: {
          id: string;
          night_date: string;
          venue_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          night_date: string;
          venue_id: string;
        };
        Update: {
          id?: string;
          night_date?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nights_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      phone_hashes: {
        Row: {
          hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          hash: string;
          user_id: string;
        };
        Update: {
          hash?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'phone_hashes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'phone_hashes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      post_comment_likes: {
        Row: {
          comment_id: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          comment_id?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_comment_likes_comment_id_fkey';
            columns: ['comment_id'];
            isOneToOne: false;
            referencedRelation: 'post_comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_comment_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_comment_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      post_comments: {
        Row: {
          created_at: string;
          id: string;
          parent_id: string | null;
          post_id: string;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          post_id: string;
          text: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          post_id?: string;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_comments_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'post_comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_comments_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_comments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_comments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      post_likes: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_likes_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      posts: {
        Row: {
          caption: string | null;
          created_at: string;
          event_id: string | null;
          expires_at: string;
          id: string;
          night_id: string | null;
          photo_path: string | null;
          user_id: string;
          visible_from: string;
        };
        ComputedFields: never;
        Insert: {
          caption?: string | null;
          created_at?: string;
          event_id?: string | null;
          expires_at: string;
          id?: string;
          night_id?: string | null;
          photo_path?: string | null;
          user_id: string;
          visible_from: string;
        };
        Update: {
          caption?: string | null;
          created_at?: string;
          event_id?: string | null;
          expires_at?: string;
          id?: string;
          night_id?: string | null;
          photo_path?: string | null;
          user_id?: string;
          visible_from?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'posts_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_night_id_fkey';
            columns: ['night_id'];
            isOneToOne: false;
            referencedRelation: 'nights';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          bio: string | null;
          birth_date: string | null;
          city_id: string | null;
          coarse_location: unknown;
          coarse_location_at: string | null;
          contacts_opt_in: boolean;
          created_at: string;
          deleted_at: string | null;
          gender: string | null;
          handle: string;
          handle_changed_at: string | null;
          handle_confirmed_at: string | null;
          handle_free_change_used: boolean;
          id: string;
          is_admin: boolean;
          is_creator: boolean;
          is_support: boolean;
          locale: string;
          location_opt_in: boolean;
          notification_prefs: NonNullable<Json>;
          terms_accepted_at: string | null;
          terms_version: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          bio?: string | null;
          birth_date?: string | null;
          city_id?: string | null;
          coarse_location?: unknown;
          coarse_location_at?: string | null;
          contacts_opt_in?: boolean;
          created_at?: string;
          deleted_at?: string | null;
          gender?: string | null;
          handle: string;
          handle_changed_at?: string | null;
          handle_confirmed_at?: string | null;
          handle_free_change_used?: boolean;
          id: string;
          is_admin?: boolean;
          is_creator?: boolean;
          is_support?: boolean;
          locale?: string;
          location_opt_in?: boolean;
          notification_prefs?: NonNullable<Json>;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          bio?: string | null;
          birth_date?: string | null;
          city_id?: string | null;
          coarse_location?: unknown;
          coarse_location_at?: string | null;
          contacts_opt_in?: boolean;
          created_at?: string;
          deleted_at?: string | null;
          gender?: string | null;
          handle?: string;
          handle_changed_at?: string | null;
          handle_confirmed_at?: string | null;
          handle_free_change_used?: boolean;
          id?: string;
          is_admin?: boolean;
          is_creator?: boolean;
          is_support?: boolean;
          locale?: string;
          location_opt_in?: boolean;
          notification_prefs?: NonNullable<Json>;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_city_id_fkey';
            columns: ['city_id'];
            isOneToOne: false;
            referencedRelation: 'cities';
            referencedColumns: ['id'];
          },
        ];
      };
      push_tokens: {
        Row: {
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          platform: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: {
          created_at: string;
          id: string;
          reason: string | null;
          reporter_id: string;
          resolved_at: string | null;
          target_id: string;
          target_kind: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          reason?: string | null;
          reporter_id: string;
          resolved_at?: string | null;
          target_id: string;
          target_kind: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          reason?: string | null;
          reporter_id?: string;
          resolved_at?: string | null;
          target_id?: string;
          target_kind?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      search_history: {
        Row: {
          searched_at: string;
          user_id: string;
          venue_id: string;
        };
        ComputedFields: never;
        Insert: {
          searched_at?: string;
          user_id: string;
          venue_id: string;
        };
        Update: {
          searched_at?: string;
          user_id?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'search_history_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'search_history_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'search_history_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      subscriptions: {
        Row: {
          current_period_end: string | null;
          product_id: string;
          provider: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          current_period_end?: string | null;
          product_id: string;
          provider?: string;
          status: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          current_period_end?: string | null;
          product_id?: string;
          provider?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subscriptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subscriptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      usage_events: {
        Row: {
          app_version: string | null;
          ended_at: string | null;
          id: number;
          kind: string;
          last_seen_at: string;
          platform: string | null;
          started_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          ended_at?: string | null;
          id?: never;
          kind: string;
          last_seen_at?: string;
          platform?: string | null;
          started_at?: string;
          user_id: string;
        };
        Update: {
          app_version?: string | null;
          ended_at?: string | null;
          id?: never;
          kind?: string;
          last_seen_at?: string;
          platform?: string | null;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'usage_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'usage_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_typical_busyness: {
        Row: {
          hour: number;
          level: number;
          source: string;
          updated_at: string;
          venue_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          hour: number;
          level: number;
          source: string;
          updated_at?: string;
          venue_id: string;
          weekday: number;
        };
        Update: {
          hour?: number;
          level?: number;
          source?: string;
          updated_at?: string;
          venue_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_typical_busyness_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venues: {
        Row: {
          address: string | null;
          city_id: string;
          created_at: string;
          created_by: string | null;
          details_synced_at: string | null;
          google_place_id: string;
          hidden_at: string | null;
          id: string;
          is_active: boolean;
          kind: string;
          location: unknown;
          name: string;
          opening_hours: Json | null;
          photo_fetched_at: string | null;
          photo_url: string | null;
          places_synced_at: string | null;
          source: string;
          spot_expires_at: string | null;
          updated_at: string;
          website_uri: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city_id: string;
          created_at?: string;
          created_by?: string | null;
          details_synced_at?: string | null;
          google_place_id: string;
          hidden_at?: string | null;
          id?: string;
          is_active?: boolean;
          kind: string;
          location?: unknown;
          name: string;
          opening_hours?: Json | null;
          photo_fetched_at?: string | null;
          photo_url?: string | null;
          places_synced_at?: string | null;
          source?: string;
          spot_expires_at?: string | null;
          updated_at?: string;
          website_uri?: string | null;
        };
        Update: {
          address?: string | null;
          city_id?: string;
          created_at?: string;
          created_by?: string | null;
          details_synced_at?: string | null;
          google_place_id?: string;
          hidden_at?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: string;
          location?: unknown;
          name?: string;
          opening_hours?: Json | null;
          photo_fetched_at?: string | null;
          photo_url?: string | null;
          places_synced_at?: string | null;
          source?: string;
          spot_expires_at?: string | null;
          updated_at?: string;
          website_uri?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'venues_city_id_fkey';
            columns: ['city_id'];
            isOneToOne: false;
            referencedRelation: 'cities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venues_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venues_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      accepted_follows: {
        Row: {
          followee_id: string;
          follower_id: string;
          responded_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          followee_id?: string | null;
          follower_id?: string | null;
          responded_at?: string | null;
        };
        Update: {
          followee_id?: string | null;
          follower_id?: string | null;
          responded_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'follows_followee_id_fkey';
            columns: ['followee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_followee_id_fkey';
            columns: ['followee_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_follower_id_fkey';
            columns: ['follower_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_follower_id_fkey';
            columns: ['follower_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      public_profiles: {
        Row: {
          age_band: string | null;
          gender: string | null;
          handle: string;
          id: string;
          is_creator: boolean;
        };
        ComputedFields: never;
        Insert: {
          age_band?: never;
          gender?: string | null;
          handle?: string | null;
          id?: string | null;
          is_creator?: boolean | null;
        };
        Update: {
          age_band?: never;
          gender?: string | null;
          handle?: string | null;
          id?: string | null;
          is_creator?: boolean | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_follow: { Args: { p_follower_id: string }; Returns: undefined };
      accept_terms: { Args: { p_version: string }; Returns: undefined };
      add_post_comment: {
        Args: { p_parent_id?: string; p_post_id: string; p_text: string };
        Returns: {
          comment_id: string;
          created_at: string;
        }[];
      };
      age_band: { Args: { p_birth_date: string }; Returns: string };
      attendance_band: { Args: { p_count: number }; Returns: string };
      block_user: { Args: { p_user_id: string }; Returns: undefined };
      cancel_event: { Args: { p_event_id: string }; Returns: undefined };
      cancel_follow_request: { Args: { p_user_id: string }; Returns: undefined };
      claim_storage_deletions: {
        Args: { p_limit?: number };
        Returns: {
          bucket_id: string;
          id: number;
          object_path: string;
        }[];
      };
      clear_avatar: { Args: Record<PropertyKey, never>; Returns: undefined };
      clear_my_phone_hash: { Args: Record<PropertyKey, never>; Returns: undefined };
      coarsen: { Args: { p_point: unknown }; Returns: unknown };
      complete_profile: {
        Args: {
          p_birth_date: string;
          p_city_slug: string;
          p_contacts_opt_in: boolean;
          p_gender: string;
          p_is_creator: boolean;
          p_locale: string;
          p_location_opt_in: boolean;
        };
        Returns: undefined;
      };
      complete_storage_deletions: { Args: { p_ids: number[] }; Returns: number };
      confirm_handle: { Args: Record<PropertyKey, never>; Returns: undefined };
      consume_places_search_session: {
        Args: { p_session_token: string; p_user_id: string };
        Returns: boolean;
      };
      count_follow_requests: { Args: Record<PropertyKey, never>; Returns: number };
      create_event: {
        Args: {
          p_description: string;
          p_ends_at: string;
          p_name: string;
          p_starts_at: string;
          p_target_age_bands?: string[];
          p_target_genders?: string[];
          p_venue_id: string;
        };
        Returns: string;
      };
      create_post: {
        Args: {
          p_caption?: string;
          p_chat_photo_path?: string;
          p_audience?: string;
          p_photo_path?: string;
          p_tagged?: string[];
        };
        Returns: {
          expires_at: string;
          post_id: string;
          visible_from: string;
        }[];
      };
      current_night_date: { Args: { p_city_id: string }; Returns: string };
      declare: {
        Args: { p_event_id?: string; p_intent: string; p_venue_id?: string };
        Returns: string;
      };
      declare_at_place: { Args: { p_google_place_id: string; p_intent: string }; Returns: string };
      declare_at_spot: {
        Args: {
          p_audience?: string;
          p_ends_at?: string;
          p_intent: string;
          p_lat: number;
          p_lng: number;
          p_name: string;
          p_starts_at?: string;
        };
        Returns: {
          declaration_id: string;
          venue_id: string;
        }[];
      };
      decline_follow: { Args: { p_follower_id: string }; Returns: undefined };
      delete_chat_message: { Args: { p_message_id: string }; Returns: undefined };
      delete_dm: { Args: { p_message_id: string }; Returns: undefined };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      delete_post: { Args: { p_post_id: string }; Returns: undefined };
      delete_post_comment: { Args: { p_comment_id: string }; Returns: undefined };
      end_usage_session: { Args: { p_id: number }; Returns: undefined };
      generate_handle: { Args: Record<PropertyKey, never>; Returns: string };
      get_user_connections: {
        Args: { p_list: string; p_user_id: string };
        Returns: {
          age_band: string;
          follow_state: string;
          follows_me: boolean;
          gender: string;
          handle: string;
          is_creator: boolean;
          is_me: boolean;
          user_id: string;
        }[];
      };
      get_active_cities: {
        Args: Record<PropertyKey, never>;
        Returns: {
          country: string;
          default_zoom: number;
          lat: number;
          lng: number;
          name: string;
          slug: string;
        }[];
      };
      get_avatar_paths: {
        Args: { p_user_ids: string[] };
        Returns: {
          avatar_path: string;
          user_id: string;
        }[];
      };
      get_blocked_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          blocked_at: string;
          handle: string;
          user_id: string;
        }[];
      };
      get_busiest_tonight: {
        Args: { p_city_slug: string; p_limit?: number };
        Returns: {
          cover_photo_url: string;
          going_band: string;
          is_estimate: boolean;
          kind: string;
          maybe_band: string;
          name: string;
          typical_level: number;
          venue_id: string;
        }[];
      };
      get_chat_message_likers: {
        Args: { p_before?: string; p_limit?: number; p_message_id: string };
        Returns: {
          created_at: string;
          handle: string;
          user_id: string;
        }[];
      };
      get_chat_photo_paths: {
        Args: { p_message_ids: string[] };
        Returns: {
          message_id: string;
          photo_path: string;
        }[];
      };
      get_city_events: {
        Args: { p_city_slug: string; p_days?: number; p_query?: string };
        Returns: {
          ends_at: string;
          event_id: string;
          going_band: string;
          is_sponsored: boolean;
          lat: number;
          lng: number;
          maybe_band: string;
          name: string;
          starts_at: string;
          timezone: string;
          venue_id: string;
          venue_kind: string;
          venue_name: string;
        }[];
      };
      get_city_map: {
        Args: { p_city_slug: string; p_view?: string };
        Returns: {
          friends_count: number;
          friends_going: string[];
          friends_going_ids: string[];
          going_band: string;
          is_declarable: boolean;
          is_estimate: boolean;
          is_hot_spot: boolean;
          is_sponsored: boolean;
          is_spot: boolean;
          kind: string;
          lat: number;
          lng: number;
          maybe_band: string;
          name: string;
          spot_ends_at: string;
          spot_starts_at: string;
          typical_level: number;
          venue_id: string;
        }[];
      };
      get_city_sync_info: {
        Args: { p_city_slug: string };
        Returns: {
          areas: string[];
          country: string;
          is_active: boolean;
          lat: number;
          lng: number;
          name: string;
          radius_m: number;
        }[];
      };
      get_dm_messages: {
        Args: { p_before?: string; p_limit?: number; p_thread: string };
        Returns: {
          created_at: string;
          id: string;
          reply_to: Json;
          sender_id: string;
          sender_is_me: boolean;
          text: string;
        }[];
      };
      get_dm_threads: {
        Args: { p_limit?: number };
        Returns: {
          last_message_at: string;
          last_sender_is_me: boolean;
          last_text: string;
          other_handle: string;
          other_user_id: string;
          thread_id: string;
          unread: boolean;
        }[];
      };
      get_dm_unread_count: { Args: Record<PropertyKey, never>; Returns: number };
      get_event_attendance: {
        Args: { p_event_id: string };
        Returns: {
          avg_age: number;
          female_pct: number;
          going_band: string;
          male_pct: number;
          maybe_band: string;
          other_pct: number;
        }[];
      };
      get_event_detail: {
        Args: { p_event_id: string };
        Returns: {
          address: string;
          avg_age: number;
          cancelled_at: string;
          city_slug: string;
          creator_handle: string;
          description: string;
          ends_at: string;
          event_id: string;
          female_pct: number;
          friends: Json;
          going_band: string;
          is_mine: boolean;
          lat: number;
          lng: number;
          male_pct: number;
          maybe_band: string;
          name: string;
          other_pct: number;
          starts_at: string;
          target_age_bands: string[];
          target_genders: string[];
          taxi_number: string;
          timezone: string;
          venue_id: string;
          venue_kind: string;
          venue_name: string;
        }[];
      };
      get_feed: {
        Args: { p_before_id?: string; p_before_visible?: string; p_limit?: number };
        Returns: {
          author_handle: string;
          author_id: string;
          caption: string;
          comment_count: number;
          expires_at: string;
          has_photo: boolean;
          is_mine: boolean;
          like_count: number;
          liked_by_me: boolean;
          night_date: string;
          post_id: string;
          venue_name: string;
          visible_from: string;
        }[];
      };
      get_feedback_screenshot_paths: {
        Args: { p_ids: string[] };
        Returns: {
          feedback_id: string;
          screenshot_path: string;
        }[];
      };
      get_follow_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_band: string;
          gender: string;
          handle: string;
          is_creator: boolean;
          requested_at: string;
          user_id: string;
        }[];
      };
      get_followers: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_band: string;
          followed_at: string;
          gender: string;
          handle: string;
          i_follow: boolean;
          is_creator: boolean;
          user_id: string;
        }[];
      };
      get_following: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_band: string;
          followed_at: string;
          follows_me: boolean;
          gender: string;
          handle: string;
          is_creator: boolean;
          tonight_venue_id: string;
          tonight_venue_name: string;
          user_id: string;
        }[];
      };
      get_my_activity: {
        Args: { p_since?: string };
        Returns: {
          actor_handle: string;
          actor_id: string;
          comment_id: string;
          created_at: string;
          kind: string;
          post_id: string;
        }[];
      };
      get_my_chat_rooms: {
        Args: Record<PropertyKey, never>;
        Returns: {
          event_id: string;
          event_name: string;
          expires_at: string;
          friends_inside: number;
          last_at: string;
          last_handle: string;
          last_kind: string;
          last_text: string;
          photo_count: number;
          room_id: string;
          venue_id: string;
          venue_name: string;
        }[];
      };
      get_my_creator_events: {
        Args: { p_scope?: string };
        Returns: {
          can_edit: boolean;
          cancelled_at: string;
          description: string;
          ends_at: string;
          event_id: string;
          going_band: string;
          is_sponsored: boolean;
          maybe_band: string;
          name: string;
          starts_at: string;
          target_age_bands: string[];
          target_genders: string[];
          timezone: string;
          venue_id: string;
          venue_kind: string;
          venue_name: string;
        }[];
      };
      get_my_declaration: {
        Args: Record<PropertyKey, never>;
        Returns: {
          declaration_id: string;
          event_id: string;
          expires_at: string;
          intent: string;
          venue_id: string;
          venue_name: string;
        }[];
      };
      get_my_notification_prefs: { Args: Record<PropertyKey, never>; Returns: Json };
      get_post: {
        Args: { p_post_id: string };
        Returns: {
          author_handle: string;
          author_id: string;
          caption: string;
          comment_count: number;
          expires_at: string;
          has_photo: boolean;
          is_mine: boolean;
          like_count: number;
          liked_by_me: boolean;
          night_date: string;
          post_id: string;
          venue_name: string;
          visible_from: string;
        }[];
      };
      get_post_comment_likers: {
        Args: { p_before?: string; p_comment_id: string; p_limit?: number };
        Returns: {
          created_at: string;
          handle: string;
          user_id: string;
        }[];
      };
      get_post_comments: {
        Args: { p_before?: string; p_limit?: number; p_post_id: string };
        Returns: {
          can_delete: boolean;
          comment_id: string;
          created_at: string;
          handle: string;
          is_mine: boolean;
          like_count: number;
          liked_by_me: boolean;
          parent_id: string;
          reply_count: number;
          text: string;
          top_liker: Json;
          user_id: string;
        }[];
      };
      get_post_likers: {
        Args: { p_limit?: number; p_post_id: string };
        Returns: {
          handle: string;
          liked_at: string;
          user_id: string;
        }[];
      };
      get_post_photo_paths: {
        Args: { p_post_ids: string[] };
        Returns: {
          photo_path: string;
          post_id: string;
        }[];
      };
      get_post_tags: {
        Args: { p_post_ids: string[] };
        Returns: { handle: string; post_id: string; user_id: string }[];
      };
      get_post_target: {
        Args: Record<PropertyKey, never>;
        Returns: {
          event_id: string;
          night_date: string;
          night_id: string;
          room_id: string;
          venue_name: string;
        }[];
      };
      get_profile_summary: {
        Args: { p_user_id: string };
        Returns: {
          age_band: string;
          bio: string;
          follow_state: string;
          followers_count: number;
          following_count: number;
          gender: string;
          handle: string;
          is_creator: boolean;
          is_me: boolean;
          posts_count: number;
        }[];
      };
      get_recommended_venue: {
        Args: { p_city_slug: string };
        Returns: {
          is_estimate: boolean;
          kind: string;
          name: string;
          reason: string;
          venue_id: string;
        }[];
      };
      get_room_members: {
        Args: { p_room_id: string };
        Returns: { handle: string; user_id: string }[];
      };
      get_room_messages: {
        Args: { p_before?: string; p_limit?: number; p_room_id: string };
        Returns: {
          created_at: string;
          handle: string;
          is_mine: boolean;
          kind: string;
          like_count: number;
          liked_by_me: boolean;
          message_id: string;
          reply_to: Json;
          text: string;
          top_liker: Json;
          user_id: string;
        }[];
      };
      get_spot_banner_paths: {
        Args: { p_venue_ids: string[] };
        Returns: { banner_path: string; venue_id: string }[];
      };
      get_stories: {
        Args: Record<PropertyKey, never>;
        Returns: {
          handle: string;
          latest_post_at: string;
          user_id: string;
        }[];
      };
      get_story_posts: {
        Args: { p_user_id: string };
        Returns: {
          author_handle: string;
          author_id: string;
          caption: string;
          comment_count: number;
          expires_at: string;
          has_photo: boolean;
          is_mine: boolean;
          like_count: number;
          liked_by_me: boolean;
          night_date: string;
          post_id: string;
          venue_name: string;
          visible_from: string;
        }[];
      };
      get_support_feedback: {
        Args: { p_before?: string; p_limit?: number };
        Returns: {
          app_version: string;
          author_handle: string;
          comment: string;
          created_at: string;
          has_screenshot: boolean;
          id: string;
          locale: string;
          platform: string;
          rating: number;
          screen: string;
        }[];
      };
      get_usage_overview: {
        Args: { p_days?: number; p_search?: string };
        Returns: {
          handle: string;
          last_app_version: string;
          last_platform: string;
          last_seen_at: string;
          logins: number;
          sessions: number;
          total_minutes: number;
          user_id: string;
        }[];
      };
      get_user_posts: {
        Args: {
          p_before_id?: string;
          p_before_visible?: string;
          p_limit?: number;
          p_user_id: string;
        };
        Returns: {
          author_handle: string;
          author_id: string;
          caption: string;
          comment_count: number;
          expires_at: string;
          has_photo: boolean;
          is_mine: boolean;
          like_count: number;
          liked_by_me: boolean;
          night_date: string;
          post_id: string;
          venue_name: string;
          visible_from: string;
        }[];
      };
      get_user_usage: {
        Args: { p_before?: string; p_limit?: number; p_user: string };
        Returns: {
          app_version: string;
          ended_at: string;
          id: number;
          kind: string;
          last_seen_at: string;
          minutes: number;
          platform: string;
          started_at: string;
        }[];
      };
      get_venue_detail: {
        Args: { p_venue_id: string };
        Returns: {
          address: string;
          city_name: string;
          city_slug: string;
          country: string;
          google_place_id: string;
          kind: string;
          lat: number;
          lng: number;
          name: string;
          opening_hours: Json;
          photo_url: string;
          spot_ends_at: string;
          spot_starts_at: string;
          taxi_number: string;
          timezone: string;
          venue_id: string;
          website_uri: string;
        }[];
      };
      get_venue_stats: {
        Args: { p_segment?: string; p_venue_id: string };
        Returns: {
          avg_age: number;
          female_pct: number;
          friends: Json;
          going_band: string;
          is_estimate: boolean;
          is_sponsored: boolean;
          male_pct: number;
          maybe_band: string;
          other_pct: number;
        }[];
      };
      has_phone_hash: { Args: Record<PropertyKey, never>; Returns: boolean };
      import_typical_apify: { Args: { p_city_slug: string; p_rows: Json }; Returns: number };
      import_typical_manual: {
        Args: { p_city_slug: string; p_rows: Json };
        Returns: {
          cells: number;
          venues: number;
        }[];
      };
      import_venue_photos_apify: { Args: { p_city_slug: string; p_rows: Json }; Returns: number };
      is_adult: { Args: { p_birth_date: string }; Returns: boolean };
      is_handle_available: { Args: { p_handle: string }; Returns: string };
      level_from_avg: { Args: { p_avg: number }; Returns: number };
      log_login: { Args: { p_app_version: string; p_platform: string }; Returns: undefined };
      mark_dm_read: { Args: { p_thread: string }; Returns: undefined };
      match_contacts: {
        Args: { p_hashes: string[] };
        Returns: {
          age_band: string;
          gender: string;
          handle: string;
          is_creator: boolean;
          user_id: string;
        }[];
      };
      night_date_at: { Args: { p_at: string; p_city_id: string }; Returns: string };
      night_end: { Args: { p_night_date: string; p_timezone: string }; Returns: string };
      open_dm_thread: { Args: { p_handle: string }; Returns: string };
      regenerate_handle: { Args: Record<PropertyKey, never>; Returns: string };
      register_push_token: { Args: { p_platform: string; p_token: string }; Returns: undefined };
      remember_venue: { Args: { p_venue_id: string }; Returns: undefined };
      remove_follower: { Args: { p_follower_id: string }; Returns: undefined };
      report: {
        Args: { p_reason?: string; p_target_id: string; p_target_kind: string };
        Returns: undefined;
      };
      request_follow: { Args: { p_user_id: string }; Returns: string };
      search_users: {
        Args: { p_query: string };
        Returns: {
          age_band: string;
          follow_state: string;
          follows_me: boolean;
          gender: string;
          handle: string;
          is_creator: boolean;
          tonight_venue_id: string;
          tonight_venue_name: string;
          user_id: string;
        }[];
      };
      search_venues: {
        Args: { p_city_slug: string; p_kind?: string; p_query?: string };
        Returns: {
          address: string;
          going_band: string;
          is_estimate: boolean;
          is_sponsored: boolean;
          kind: string;
          maybe_band: string;
          name: string;
          venue_id: string;
        }[];
      };
      send_chat_message: {
        Args: { p_photo_path?: string; p_reply_to?: string; p_room_id: string; p_text?: string };
        Returns: {
          created_at: string;
          message_id: string;
        }[];
      };
      send_dm: {
        Args: { p_reply_to?: string; p_text: string; p_thread: string };
        Returns: {
          created_at: string;
          id: string;
        }[];
      };
      set_avatar: { Args: { p_path: string }; Returns: undefined };
      set_chat_message_like: {
        Args: { p_liked: boolean; p_message_id: string };
        Returns: {
          like_count: number;
          liked_by_me: boolean;
        }[];
      };
      set_handle: { Args: { p_handle: string }; Returns: string };
      set_locale: { Args: { p_locale: string }; Returns: undefined };
      set_my_bio: { Args: { p_bio: string }; Returns: string };
      set_my_notification_prefs: { Args: { p_prefs: Json }; Returns: Json };
      set_my_phone_hash: { Args: { p_hash: string }; Returns: undefined };
      set_post_comment_like: {
        Args: { p_comment_id: string; p_liked: boolean };
        Returns: {
          like_count: number;
          liked_by_me: boolean;
        }[];
      };
      set_profile_public: { Args: { p_public: boolean }; Returns: boolean };
      set_post_like: {
        Args: { p_liked: boolean; p_post_id: string };
        Returns: {
          like_count: number;
          liked_by_me: boolean;
        }[];
      };
      set_profile_city: { Args: { p_city_slug: string }; Returns: undefined };
      set_spot_banner: {
        Args: { p_path: string | null; p_venue_id: string };
        Returns: undefined;
      };
      set_venue_details: {
        Args: { p_google_place_id: string; p_website_uri: string };
        Returns: boolean;
      };
      start_usage_session: { Args: { p_app_version: string; p_platform: string }; Returns: number };
      submit_feedback: {
        Args: {
          p_app_version: string;
          p_comment: string;
          p_locale: string;
          p_platform: string;
          p_rating: number;
          p_screen: string;
          p_screenshot_path: string;
        };
        Returns: string;
      };
      sync_places_venues: {
        Args: { p_city_slug: string; p_rows: Json };
        Returns: {
          demo_deactivated: number;
          inserted: number;
          updated: number;
        }[];
      };
      touch_usage_session: { Args: { p_id: number }; Returns: undefined };
      typical_level: { Args: { p_at: string; p_venue_id: string }; Returns: number };
      unblock_user: { Args: { p_user_id: string }; Returns: undefined };
      undeclare: { Args: Record<PropertyKey, never>; Returns: undefined };
      unfollow: { Args: { p_user_id: string }; Returns: undefined };
      unregister_push_token: { Args: { p_token: string }; Returns: undefined };
      update_coarse_location: { Args: { p_lat: number; p_lng: number }; Returns: undefined };
      update_event: {
        Args: {
          p_description: string;
          p_ends_at: string;
          p_event_id: string;
          p_name: string;
          p_starts_at: string;
          p_target_age_bands?: string[];
          p_target_genders?: string[];
        };
        Returns: undefined;
      };
      upsert_search_place: { Args: { p_city_slug: string; p_row: Json }; Returns: string };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
