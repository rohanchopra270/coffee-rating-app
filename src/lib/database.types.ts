// Generated from the live Supabase schema. Regenerate after any migration:
//   npx supabase gen types typescript --project-id ktfmvtkrbozjnlwjqufv > src/lib/database.types.ts
// Do not hand-edit — hand-written row types are what let a wrong query shape
// reach runtime unnoticed.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      cafes: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          id: string
          is_demo: boolean
          lat: number
          lng: number
          name: string
          source: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_demo?: boolean
          lat: number
          lng: number
          name: string
          source?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_demo?: boolean
          lat?: number
          lng?: number
          name?: string
          source?: string | null
        }
        Relationships: []
      }
      club_members: {
        Row: {
          club_id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          club_id: string
          joined_at?: string
          role: string
          user_id: string
        }
        Update: {
          club_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string | null
          name: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_code?: string | null
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_code?: string | null
          name?: string
        }
        Relationships: []
      }
      entries: {
        Row: {
          cafe_id: string | null
          comment: string | null
          created_at: string
          entry_type: string | null
          id: string
          item_name: string
          logged_date: string
          photo_url: string | null
          rating: number | null
          user_id: string | null
        }
        Insert: {
          cafe_id?: string | null
          comment?: string | null
          created_at?: string
          entry_type?: string | null
          id?: string
          item_name: string
          logged_date?: string
          photo_url?: string | null
          rating?: number | null
          user_id?: string | null
        }
        Update: {
          cafe_id?: string | null
          comment?: string | null
          created_at?: string
          entry_type?: string | null
          id?: string
          item_name?: string
          logged_date?: string
          photo_url?: string | null
          rating?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entries_cafe_id_fkey"
            columns: ["cafe_id"]
            isOneToOne: false
            referencedRelation: "cafes"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_clubs: {
        Row: {
          club_id: string
          created_at: string
          entry_id: string
        }
        Insert: {
          club_id: string
          created_at?: string
          entry_id: string
        }
        Update: {
          club_id?: string
          created_at?: string
          entry_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_clubs_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_clubs_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          go_to_order: string | null
          home_city: string | null
          id: string
          welcomed_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          go_to_order?: string | null
          home_city?: string | null
          id: string
          welcomed_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          go_to_order?: string | null
          home_city?: string | null
          id?: string
          welcomed_at?: string | null
        }
        Relationships: []
      }
      wishlist_item_clubs: {
        Row: {
          club_id: string
          created_at: string
          wishlist_item_id: string
        }
        Insert: {
          club_id: string
          created_at?: string
          wishlist_item_id: string
        }
        Update: {
          club_id?: string
          created_at?: string
          wishlist_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_item_clubs_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_item_clubs_wishlist_item_id_fkey"
            columns: ["wishlist_item_id"]
            isOneToOne: false
            referencedRelation: "wishlist_items"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          cafe_id: string | null
          created_at: string
          id: string
          note: string | null
          user_id: string | null
        }
        Insert: {
          cafe_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          user_id?: string | null
        }
        Update: {
          cafe_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_cafe_id_fkey"
            columns: ["cafe_id"]
            isOneToOne: false
            referencedRelation: "cafes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_view_entry: { Args: { p_entry_id: string }; Returns: boolean }
      can_view_wishlist_item: {
        Args: { p_wishlist_item_id: string }
        Returns: boolean
      }
      create_club: {
        Args: { p_name: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string | null
          name: string
        }
        SetofOptions: {
          from: "*"
          to: "clubs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_entry: {
        Args: {
          p_cafe_id: string
          p_club_ids: string[]
          p_comment: string
          p_entry_type: string
          p_item_name: string
          p_logged_date: string
          p_photo_url: string
          p_rating: number
        }
        Returns: {
          cafe_id: string | null
          comment: string | null
          created_at: string
          entry_type: string | null
          id: string
          item_name: string
          logged_date: string
          photo_url: string | null
          rating: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_wishlist_item: {
        Args: { p_cafe_id: string; p_club_ids: string[]; p_note: string }
        Returns: {
          cafe_id: string | null
          created_at: string
          id: string
          note: string | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "wishlist_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_club: { Args: { p_club_id: string }; Returns: undefined }
      is_club_member: { Args: { p_club_id: string }; Returns: boolean }
      is_club_owner: { Args: { p_club_id: string }; Returns: boolean }
      is_guest: { Args: never; Returns: boolean }
      start_demo: { Args: never; Returns: undefined }
      shares_club_with: { Args: { p_user_id: string }; Returns: boolean }
      leave_club: { Args: { p_club_id: string }; Returns: undefined }
      join_club: {
        Args: { p_invite_code: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string | null
          name: string
        }
        SetofOptions: {
          from: "*"
          to: "clubs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      owns_entry: { Args: { p_entry_id: string }; Returns: boolean }
      owns_wishlist_item: {
        Args: { p_wishlist_item_id: string }
        Returns: boolean
      }
      regenerate_invite_code: {
        Args: { p_club_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string | null
          name: string
        }
        SetofOptions: {
          from: "*"
          to: "clubs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rename_club: {
        Args: { p_club_id: string; p_name: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string | null
          name: string
        }
        SetofOptions: {
          from: "*"
          to: "clubs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_entry: {
        Args: {
          p_cafe_id?: string
          p_club_ids: string[]
          p_comment: string
          p_entry_id: string
          p_entry_type: string
          p_item_name: string
          p_logged_date: string
          p_photo_url: string
          p_rating: number
        }
        Returns: {
          cafe_id: string | null
          comment: string | null
          created_at: string
          entry_type: string | null
          id: string
          item_name: string
          logged_date: string
          photo_url: string | null
          rating: number | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_wishlist_item: {
        Args: {
          p_club_ids: string[]
          p_note: string
          p_wishlist_item_id: string
        }
        Returns: {
          cafe_id: string | null
          created_at: string
          id: string
          note: string | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "wishlist_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
