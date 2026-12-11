// Hand-written to match supabase/migrations/*_wardrobe.sql.
// Once the project is linked you can regenerate it with:
//   npx supabase gen types typescript --remote > supabase/functions/_shared/database.types.ts
// (and copy it to web/src/lib/database.types.ts)

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type HouseholdRow = {
  id: string
  name: string
  invite_code: string
  created_at: string
}

export type Database = {
  public: {
    Tables: {
      households: {
        Row: HouseholdRow
        Insert: { id?: string; name: string; invite_code?: string; created_at?: string }
        Update: { id?: string; name?: string; invite_code?: string; created_at?: string }
        Relationships: []
      }
      household_members: {
        Row: { household_id: string; user_id: string; display_name: string; joined_at: string; time_zone: string | null }
        Insert: { household_id: string; user_id: string; display_name: string; joined_at?: string; time_zone?: string | null }
        Update: { household_id?: string; user_id?: string; display_name?: string; joined_at?: string; time_zone?: string | null }
        Relationships: [
          {
            foreignKeyName: 'household_members_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
        ]
      }
      items: {
        Row: {
          id: string
          household_id: string
          owner_id: string | null
          name: string
          category: string
          colours: string[]
          material: string | null
          seasons: string[]
          formality: string | null
          fit: string | null
          tags: string[]
          description: string | null
          photo_path: string | null
          last_worn_on: string | null
          catalog_code: string | null
          status: string
          notes: string | null
          section: string | null
          in_rotation: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          owner_id?: string | null
          name: string
          category?: string
          colours?: string[]
          material?: string | null
          seasons?: string[]
          formality?: string | null
          fit?: string | null
          tags?: string[]
          description?: string | null
          photo_path?: string | null
          last_worn_on?: string | null
          catalog_code?: string | null
          status?: string
          notes?: string | null
          section?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          owner_id?: string | null
          name?: string
          category?: string
          colours?: string[]
          material?: string | null
          seasons?: string[]
          formality?: string | null
          fit?: string | null
          tags?: string[]
          description?: string | null
          photo_path?: string | null
          last_worn_on?: string | null
          catalog_code?: string | null
          status?: string
          notes?: string | null
          section?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'items_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
        ]
      }
      outfits: {
        Row: {
          id: string
          household_id: string
          name: string
          kind: string
          occasion: string | null
          note: string | null
          created_by: string
          is_favourite: boolean
          last_worn_on: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          name: string
          kind?: string
          occasion?: string | null
          note?: string | null
          created_by?: string
          is_favourite?: boolean
          last_worn_on?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          name?: string
          kind?: string
          occasion?: string | null
          note?: string | null
          created_by?: string
          is_favourite?: boolean
          last_worn_on?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'outfits_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
        ]
      }
      outfit_items: {
        Row: { outfit_id: string; item_id: string; position: number }
        Insert: { outfit_id: string; item_id: string; position?: number }
        Update: { outfit_id?: string; item_id?: string; position?: number }
        Relationships: [
          {
            foreignKeyName: 'outfit_items_outfit_id_fkey'
            columns: ['outfit_id']
            isOneToOne: false
            referencedRelation: 'outfits'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'outfit_items_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'items'
            referencedColumns: ['id']
          },
        ]
      }
      calendar_entries: {
        Row: {
          id: string
          household_id: string
          day: string
          wearer_id: string | null
          outfit_id: string
          note: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          household_id: string
          day: string
          wearer_id?: string | null
          outfit_id: string
          note?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          household_id?: string
          day?: string
          wearer_id?: string | null
          outfit_id?: string
          note?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'calendar_entries_household_id_fkey'
            columns: ['household_id']
            isOneToOne: false
            referencedRelation: 'households'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'calendar_entries_outfit_id_fkey'
            columns: ['outfit_id']
            isOneToOne: false
            referencedRelation: 'outfits'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      is_household_member: { Args: { hid: string }; Returns: boolean }
      create_household: { Args: { household_name: string; my_display_name: string }; Returns: HouseholdRow }
      join_household: { Args: { code: string; my_display_name: string }; Returns: HouseholdRow }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
