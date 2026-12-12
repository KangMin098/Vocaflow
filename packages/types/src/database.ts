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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      _book_refetch_20261112_backup: {
        Row: {
          id: string | null
          lineage_before: Json | null
          source_fetched_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          lineage_before?: Json | null
          source_fetched_at?: string | null
        }
        Update: {
          id?: string | null
          lineage_before?: Json | null
          source_fetched_at?: string | null
        }
        Relationships: []
      }
      _dict_authored_backup_20261113: {
        Row: {
          backed_up_at: string
          original: NonNullable<Json>
          word: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          original: NonNullable<Json>
          word: string
        }
        Update: {
          backed_up_at?: string
          original?: NonNullable<Json>
          word?: string
        }
        Relationships: []
      }
      _s6_fn_backup: {
        Row: {
          def: string
          fn: string
          saved_at: string
        }
        ComputedFields: never
        Insert: {
          def: string
          fn: string
          saved_at?: string
        }
        Update: {
          def?: string
          fn?: string
          saved_at?: string
        }
        Relationships: []
      }
      _sw_authored_backup_20261113: {
        Row: {
          id: string
          original: NonNullable<Json>
          set_id: string
          synced_at: string
          word: string
        }
        ComputedFields: never
        Insert: {
          id: string
          original: NonNullable<Json>
          set_id: string
          synced_at?: string
          word: string
        }
        Update: {
          id?: string
          original?: NonNullable<Json>
          set_id?: string
          synced_at?: string
          word?: string
        }
        Relationships: []
      }
      archaic_candidates: {
        Row: {
          ai_generated: boolean | null
          book_count: number
          classification: string | null
          created_at: string | null
          first_seen_book_id: string | null
          processed_at: string | null
          sample_sentence: string | null
          total_frequency: number
          updated_at: string | null
          word: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean | null
          book_count?: number
          classification?: string | null
          created_at?: string | null
          first_seen_book_id?: string | null
          processed_at?: string | null
          sample_sentence?: string | null
          total_frequency?: number
          updated_at?: string | null
          word: string
        }
        Update: {
          ai_generated?: boolean | null
          book_count?: number
          classification?: string | null
          created_at?: string | null
          first_seen_book_id?: string | null
          processed_at?: string | null
          sample_sentence?: string | null
          total_frequency?: number
          updated_at?: string | null
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "archaic_candidates_first_seen_book_id_fkey"
            columns: ["first_seen_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      archaic_dictionary: {
        Row: {
          book_count: number | null
          created_at: string | null
          era: string | null
          generated_by: string | null
          is_learnable: boolean | null
          meaning_ko: string
          modern_equivalent: string | null
          pos: string | null
          source: string | null
          total_frequency: number | null
          usage_note: string | null
          word: string
        }
        ComputedFields: never
        Insert: {
          book_count?: number | null
          created_at?: string | null
          era?: string | null
          generated_by?: string | null
          is_learnable?: boolean | null
          meaning_ko: string
          modern_equivalent?: string | null
          pos?: string | null
          source?: string | null
          total_frequency?: number | null
          usage_note?: string | null
          word: string
        }
        Update: {
          book_count?: number | null
          created_at?: string | null
          era?: string | null
          generated_by?: string | null
          is_learnable?: boolean | null
          meaning_ko?: string
          modern_equivalent?: string | null
          pos?: string | null
          source?: string | null
          total_frequency?: number | null
          usage_note?: string | null
          word?: string
        }
        Relationships: []
      }
      article_compose_batches: {
        Row: {
          created_at: string
          created_by: string | null
          event_occurred_at: string | null
          id: string
          status: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          event_occurred_at?: string | null
          id?: string
          status?: string
          topic: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_occurred_at?: string | null
          id?: string
          status?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      article_compose_candidates: {
        Row: {
          batch_id: string | null
          first_seen_at: string
          id: string
          published_at: string
          publisher: string
          source_key: string
          status: string
          title: string
          url: string
          wire: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          first_seen_at?: string
          id?: string
          published_at: string
          publisher: string
          source_key: string
          status?: string
          title: string
          url: string
          wire?: string | null
        }
        Update: {
          batch_id?: string | null
          first_seen_at?: string
          id?: string
          published_at?: string
          publisher?: string
          source_key?: string
          status?: string
          title?: string
          url?: string
          wire?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "article_compose_candidates_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "article_compose_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      article_compose_feeds: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          label: string
          last_found: number | null
          last_note: string | null
          last_polled_at: string | null
          robots_at: string | null
          robots_status: string | null
          source_key: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          label: string
          last_found?: number | null
          last_note?: string | null
          last_polled_at?: string | null
          robots_at?: string | null
          robots_status?: string | null
          source_key: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          label?: string
          last_found?: number | null
          last_note?: string | null
          last_polled_at?: string | null
          robots_at?: string | null
          robots_status?: string | null
          source_key?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      article_compose_gates: {
        Row: {
          article_id: string
          checked_at: string
          content_hash: string
          detail: string
          invariant: string
          severity: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          checked_at?: string
          content_hash: string
          detail: string
          invariant: string
          severity: string
          verdict: string
        }
        Update: {
          article_id?: string
          checked_at?: string
          content_hash?: string
          detail?: string
          invariant?: string
          severity?: string
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_compose_gates_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "article_compose_gates_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_compose_jobs: {
        Row: {
          activities: string[]
          article_id: string | null
          attempts: number
          avg_sentence_words: number
          batch_id: string | null
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          directives: string[]
          id: string
          last_error: string | null
          register: string
          skill_focus: string
          source_article_id: string | null
          status: string
          target_v_level: number
          track: string
          updated_at: string
          words_max: number
          words_min: number
        }
        ComputedFields: never
        Insert: {
          activities?: string[]
          article_id?: string | null
          attempts?: number
          avg_sentence_words: number
          batch_id?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          directives?: string[]
          id?: string
          last_error?: string | null
          register: string
          skill_focus: string
          source_article_id?: string | null
          status?: string
          target_v_level: number
          track: string
          updated_at?: string
          words_max: number
          words_min: number
        }
        Update: {
          activities?: string[]
          article_id?: string | null
          attempts?: number
          avg_sentence_words?: number
          batch_id?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          directives?: string[]
          id?: string
          last_error?: string | null
          register?: string
          skill_focus?: string
          source_article_id?: string | null
          status?: string
          target_v_level?: number
          track?: string
          updated_at?: string
          words_max?: number
          words_min?: number
        }
        Relationships: [
          {
            foreignKeyName: "article_compose_jobs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "article_compose_jobs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_compose_jobs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "article_compose_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_compose_jobs_source_article_id_fkey"
            columns: ["source_article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "article_compose_jobs_source_article_id_fkey"
            columns: ["source_article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_compose_sources: {
        Row: {
          access_basis: string
          batch_id: string
          fetched_at: string
          fingerprint: NonNullable<Json>
          id: string
          published_at: string | null
          publisher: string
          robots_checked_at: string | null
          url: string
          wire: string | null
        }
        ComputedFields: never
        Insert: {
          access_basis?: string
          batch_id: string
          fetched_at?: string
          fingerprint: NonNullable<Json>
          id?: string
          published_at?: string | null
          publisher: string
          robots_checked_at?: string | null
          url: string
          wire?: string | null
        }
        Update: {
          access_basis?: string
          batch_id?: string
          fetched_at?: string
          fingerprint?: NonNullable<Json>
          id?: string
          published_at?: string | null
          publisher?: string
          robots_checked_at?: string | null
          url?: string
          wire?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "article_compose_sources_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "article_compose_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      article_fact_attestation: {
        Row: {
          fact_id: string
          ordinal: number
          source_id: string
        }
        ComputedFields: never
        Insert: {
          fact_id: string
          ordinal: number
          source_id: string
        }
        Update: {
          fact_id?: string
          ordinal?: number
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_fact_attestation_fact_id_fkey"
            columns: ["fact_id"]
            isOneToOne: false
            referencedRelation: "article_fact_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_fact_attestation_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "article_compose_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      article_fact_ledger: {
        Row: {
          batch_id: string
          claim: string
          created_at: string
          id: string
          kind: string
          quote: string | null
          quote_is_public: boolean | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          claim: string
          created_at?: string
          id?: string
          kind: string
          quote?: string | null
          quote_is_public?: boolean | null
        }
        Update: {
          batch_id?: string
          claim?: string
          created_at?: string
          id?: string
          kind?: string
          quote?: string | null
          quote_is_public?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "article_fact_ledger_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "article_compose_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      article_practice_receipt: {
        Row: {
          answer_key_sha256: string
          article_id: string
          attempt_id: string
          captured_at: string
          correct: boolean
          feedback_revision_id: string
          item_id: string
          item_type: string
          presentation: NonNullable<Json>
          presentation_sha256: string
          returned_answer_index: number | null
          returned_explanation: NonNullable<Json>
          returned_feedback: NonNullable<Json>
          submitted_choice_index: number
          text_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_key_sha256: string
          article_id: string
          attempt_id: string
          captured_at?: string
          correct: boolean
          feedback_revision_id?: string
          item_id: string
          item_type: string
          presentation: NonNullable<Json>
          presentation_sha256: string
          returned_answer_index?: number | null
          returned_explanation: NonNullable<Json>
          returned_feedback: NonNullable<Json>
          submitted_choice_index: number
          text_id: string
          user_id: string
        }
        Update: {
          answer_key_sha256?: string
          article_id?: string
          attempt_id?: string
          captured_at?: string
          correct?: boolean
          feedback_revision_id?: string
          item_id?: string
          item_type?: string
          presentation?: NonNullable<Json>
          presentation_sha256?: string
          returned_answer_index?: number | null
          returned_explanation?: NonNullable<Json>
          returned_feedback?: NonNullable<Json>
          submitted_choice_index?: number
          text_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_practice_receipt_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "csat_item_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      authored_item: {
        Row: {
          annotation_ref: string
          body: NonNullable<Json>
          created_at: string
          created_by: string | null
          gold: NonNullable<Json>
          intended_role: string
          passage_group: string
          passage_key: string
          provenance: NonNullable<Json>
          ref: string
          role_class: string
          task_id: string
          task_key: string
        }
        ComputedFields: never
        Insert: {
          annotation_ref: string
          body: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          gold: NonNullable<Json>
          intended_role: string
          passage_group: string
          passage_key: string
          provenance: NonNullable<Json>
          ref: string
          role_class: string
          task_id: string
          task_key: string
        }
        Update: {
          annotation_ref?: string
          body?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          gold?: NonNullable<Json>
          intended_role?: string
          passage_group?: string
          passage_key?: string
          provenance?: NonNullable<Json>
          ref?: string
          role_class?: string
          task_id?: string
          task_key?: string
        }
        Relationships: []
      }
      authored_item_supersession: {
        Row: {
          created_at: string
          reason: string
          ref: string
          superseded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason: string
          ref: string
          superseded_by: string
        }
        Update: {
          created_at?: string
          reason?: string
          ref?: string
          superseded_by?: string
        }
        Relationships: []
      }
      bank_attempt: {
        Row: {
          csat_attempt_id: string
          id: string
          is_correct: boolean
          item_id: string
          lesson_id: string
          received_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          csat_attempt_id: string
          id?: string
          is_correct: boolean
          item_id: string
          lesson_id: string
          received_at?: string
          user_id: string
        }
        Update: {
          csat_attempt_id?: string
          id?: string
          is_correct?: boolean
          item_id?: string
          lesson_id?: string
          received_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_attempt_csat_attempt_id_fkey"
            columns: ["csat_attempt_id"]
            isOneToOne: false
            referencedRelation: "csat_item_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_attempt_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "bank_item"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "bank_attempt_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "bank_lesson"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_item: {
        Row: {
          admitted_at: string | null
          admitted_digest: string | null
          created_at: string
          item_id: string
          maker_batch: string | null
          maker_model: string
          maker_session: string
          review_summary: NonNullable<Json>
          run_id: string
          source_article_id: string
          source_checked_at: string | null
          source_policy_version: number | null
          state: string
          state_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admitted_at?: string | null
          admitted_digest?: string | null
          created_at?: string
          item_id: string
          maker_batch?: string | null
          maker_model: string
          maker_session: string
          review_summary?: NonNullable<Json>
          run_id: string
          source_article_id: string
          source_checked_at?: string | null
          source_policy_version?: number | null
          state?: string
          state_reason?: string | null
          updated_at?: string
        }
        Update: {
          admitted_at?: string | null
          admitted_digest?: string | null
          created_at?: string
          item_id?: string
          maker_batch?: string | null
          maker_model?: string
          maker_session?: string
          review_summary?: NonNullable<Json>
          run_id?: string
          source_article_id?: string
          source_checked_at?: string | null
          source_policy_version?: number | null
          state?: string
          state_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_item_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_dcp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_item_source_article_id_fkey"
            columns: ["source_article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "bank_item_source_article_id_fkey"
            columns: ["source_article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_lesson: {
        Row: {
          est_minutes: number
          id: string
          no: number
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          est_minutes: number
          id?: string
          no: number
          unit_id: string
        }
        Update: {
          est_minutes?: number
          id?: string
          no?: number
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_lesson_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "bank_unit"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_lesson_item: {
        Row: {
          external_ref: string | null
          item_digest: string | null
          item_id: string | null
          lesson_id: string
          pos: number
        }
        ComputedFields: never
        Insert: {
          external_ref?: string | null
          item_digest?: string | null
          item_id?: string | null
          lesson_id: string
          pos: number
        }
        Update: {
          external_ref?: string | null
          item_digest?: string | null
          item_id?: string | null
          lesson_id?: string
          pos?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_lesson_item_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "bank_item"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "bank_lesson_item_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "bank_lesson"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_lesson_progress: {
        Row: {
          explanation_opened: boolean
          finished_at: string | null
          lesson_id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          explanation_opened?: boolean
          finished_at?: string | null
          lesson_id: string
          started_at?: string
          user_id: string
        }
        Update: {
          explanation_opened?: boolean
          finished_at?: string | null
          lesson_id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "bank_lesson"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_passage_review: {
        Row: {
          article_id: string
          checked: NonNullable<Json>
          created_at: string
          fix_note: string | null
          id: string
          passage_sha256: string
          reasons: NonNullable<Json>
          reviewer_model: string
          reviewer_session: string
          run_id: string
          span_id: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          checked?: NonNullable<Json>
          created_at?: string
          fix_note?: string | null
          id?: string
          passage_sha256: string
          reasons?: NonNullable<Json>
          reviewer_model: string
          reviewer_session: string
          run_id: string
          span_id?: string | null
          verdict: string
        }
        Update: {
          article_id?: string
          checked?: NonNullable<Json>
          created_at?: string
          fix_note?: string | null
          id?: string
          passage_sha256?: string
          reasons?: NonNullable<Json>
          reviewer_model?: string
          reviewer_session?: string
          run_id?: string
          span_id?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_passage_review_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "bank_passage_review_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_passage_review_span_id_fkey"
            columns: ["span_id"]
            isOneToOne: false
            referencedRelation: "source_ledger_span"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_product: {
        Row: {
          basis: string
          closed_at: string | null
          created_at: string
          edition: number
          id: string
          item_types: string[]
          items_per_lesson: number
          kind: string
          lesson_minutes: number
          lessons_per_unit: number
          map_task: string
          method: string
          opened_at: string | null
          passage_band: string
          passage_sent_avg: number | null
          passage_vl_avg: number | null
          revision: number
          run_id: string
          spec: NonNullable<Json>
          state: string
          title: string
          units: number
        }
        ComputedFields: never
        Insert: {
          basis: string
          closed_at?: string | null
          created_at?: string
          edition?: number
          id?: string
          item_types: string[]
          items_per_lesson: number
          kind?: string
          lesson_minutes: number
          lessons_per_unit: number
          map_task: string
          method?: string
          opened_at?: string | null
          passage_band: string
          passage_sent_avg?: number | null
          passage_vl_avg?: number | null
          revision?: number
          run_id: string
          spec?: NonNullable<Json>
          state?: string
          title: string
          units: number
        }
        Update: {
          basis?: string
          closed_at?: string | null
          created_at?: string
          edition?: number
          id?: string
          item_types?: string[]
          items_per_lesson?: number
          kind?: string
          lesson_minutes?: number
          lessons_per_unit?: number
          map_task?: string
          method?: string
          opened_at?: string | null
          passage_band?: string
          passage_sent_avg?: number | null
          passage_vl_avg?: number | null
          revision?: number
          run_id?: string
          spec?: NonNullable<Json>
          state?: string
          title?: string
          units?: number
        }
        Relationships: []
      }
      bank_unit: {
        Row: {
          id: string
          item_type: string
          no: number
          product_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_type: string
          no: number
          product_id: string
        }
        Update: {
          id?: string
          item_type?: string
          no?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_unit_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "bank_product"
            referencedColumns: ["id"]
          },
        ]
      }
      book_curation_jobs: {
        Row: {
          book_id: string
          book_v_level: number | null
          chapter_definition: Json | null
          chapters_done: number | null
          chapters_total: number | null
          claimed_at: string | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          librivox_chapters: Json | null
          librivox_mapping: Json | null
          mode: string | null
          note: string | null
          panels_done: number | null
          panels_total: number | null
          questions_created: number | null
          result: Json | null
          source_chapters: Json | null
          status: string
          target_per_chapter: number | null
          task_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          book_v_level?: number | null
          chapter_definition?: Json | null
          chapters_done?: number | null
          chapters_total?: number | null
          claimed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          librivox_chapters?: Json | null
          librivox_mapping?: Json | null
          mode?: string | null
          note?: string | null
          panels_done?: number | null
          panels_total?: number | null
          questions_created?: number | null
          result?: Json | null
          source_chapters?: Json | null
          status?: string
          target_per_chapter?: number | null
          task_type?: string
          updated_at?: string
        }
        Update: {
          book_id?: string
          book_v_level?: number | null
          chapter_definition?: Json | null
          chapters_done?: number | null
          chapters_total?: number | null
          claimed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          librivox_chapters?: Json | null
          librivox_mapping?: Json | null
          mode?: string | null
          note?: string | null
          panels_done?: number | null
          panels_total?: number | null
          questions_created?: number | null
          result?: Json | null
          source_chapters?: Json | null
          status?: string
          target_per_chapter?: number | null
          task_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_curation_jobs_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_extraction_audit: {
        Row: {
          computed_at: string
          defect: string
          library_book_id: string
          occurrences: number
          rows: number
          words: number
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          defect: string
          library_book_id: string
          occurrences?: number
          rows?: number
          words?: number
        }
        Update: {
          computed_at?: string
          defect?: string
          library_book_id?: string
          occurrences?: number
          rows?: number
          words?: number
        }
        Relationships: [
          {
            foreignKeyName: "book_extraction_audit_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_lineart_specs: {
        Row: {
          book_id: string
          chapter_idx: number
          created_at: string
          id: string
          spec: NonNullable<Json>
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          book_id: string
          chapter_idx: number
          created_at?: string
          id?: string
          spec: NonNullable<Json>
          status?: string
          version?: number
        }
        Update: {
          book_id?: string
          chapter_idx?: number
          created_at?: string
          id?: string
          spec?: NonNullable<Json>
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "book_lineart_specs_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      class_assignment_progress: {
        Row: {
          assignment_id: string
          collected_at: string | null
          opened_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          collected_at?: string | null
          opened_at?: string
          user_id: string
        }
        Update: {
          assignment_id?: string
          collected_at?: string | null
          opened_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_assignment_progress_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "class_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      class_assignments: {
        Row: {
          class_id: string
          created_at: string
          created_by: string
          id: string
          title: string
          words: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by: string
          id?: string
          title: string
          words: NonNullable<Json>
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string
          id?: string
          title?: string
          words?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "class_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          class_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          id: string
          invite_code: string
          name: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invite_code: string
          name: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invite_code?: string
          name?: string
          teacher_id?: string
        }
        Relationships: []
      }
      content_ai_decision: {
        Row: {
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          created_at: string
          decided_by: string
          decider_role: string
          gold_hash: string
          human_review: boolean
          id: string
          js_body_sha256: string
          js_gold_sha256: string
          js_item_sha256: string
          receipt_sha256: string
          reviews: NonNullable<Json>
          rights_basis: string
          rights_grant: boolean
          scope: string[]
          set_name: string
          source_file_sha256: string
        }
        ComputedFields: never
        Insert: {
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          created_at?: string
          decided_by: string
          decider_role: string
          gold_hash: string
          human_review?: boolean
          id?: string
          js_body_sha256: string
          js_gold_sha256: string
          js_item_sha256: string
          receipt_sha256: string
          reviews: NonNullable<Json>
          rights_basis: string
          rights_grant?: boolean
          scope: string[]
          set_name: string
          source_file_sha256: string
        }
        Update: {
          artifact_kind?: string
          artifact_ref?: string
          artifact_revision?: string
          created_at?: string
          decided_by?: string
          decider_role?: string
          gold_hash?: string
          human_review?: boolean
          id?: string
          js_body_sha256?: string
          js_gold_sha256?: string
          js_item_sha256?: string
          receipt_sha256?: string
          reviews?: NonNullable<Json>
          rights_basis?: string
          rights_grant?: boolean
          scope?: string[]
          set_name?: string
          source_file_sha256?: string
        }
        Relationships: []
      }
      content_ai_decision_revocation: {
        Row: {
          created_at: string
          decision_id: string
          reason: string
          revoked_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision_id: string
          reason: string
          revoked_by: string
        }
        Update: {
          created_at?: string
          decision_id?: string
          reason?: string
          revoked_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_ai_decision_revocation_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: true
            referencedRelation: "content_ai_decision"
            referencedColumns: ["id"]
          },
        ]
      }
      content_chunks: {
        Row: {
          byte_size: number
          content: string
          created_at: string
          hash: string
          ref_count: number
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          content: string
          created_at?: string
          hash: string
          ref_count?: number
        }
        Update: {
          byte_size?: number
          content?: string
          created_at?: string
          hash?: string
          ref_count?: number
        }
        Relationships: []
      }
      content_human_decision: {
        Row: {
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          basis: string
          created_at: string
          decided_by: string
          decider_role: string
          evidence_ref: string
          id: string
          kind: string
          note: string | null
          scope: string[]
          subject_hash: string
        }
        ComputedFields: never
        Insert: {
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          basis: string
          created_at?: string
          decided_by: string
          decider_role: string
          evidence_ref: string
          id?: string
          kind: string
          note?: string | null
          scope: string[]
          subject_hash: string
        }
        Update: {
          artifact_kind?: string
          artifact_ref?: string
          artifact_revision?: string
          basis?: string
          created_at?: string
          decided_by?: string
          decider_role?: string
          evidence_ref?: string
          id?: string
          kind?: string
          note?: string | null
          scope?: string[]
          subject_hash?: string
        }
        Relationships: []
      }
      content_human_decision_revocation: {
        Row: {
          created_at: string
          decision_id: string
          reason: string
          revoked_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision_id: string
          reason: string
          revoked_by: string
        }
        Update: {
          created_at?: string
          decision_id?: string
          reason?: string
          revoked_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_human_decision_revocation_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: true
            referencedRelation: "content_human_decision"
            referencedColumns: ["id"]
          },
        ]
      }
      content_qualification: {
        Row: {
          analysis_revision: string | null
          annotation_hash: string | null
          annotation_ref: string | null
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          axes: NonNullable<Json>
          created_at: string
          created_by: string | null
          defects: string[]
          evidence_ids: string[]
          gold_hash: string | null
          gold_revision: string | null
          id: string
          method: string
          role: string
          rules_version: string
          source_hash: string | null
          source_revision: string | null
          supersedes: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_revision?: string | null
          annotation_hash?: string | null
          annotation_ref?: string | null
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          axes: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          defects?: string[]
          evidence_ids?: string[]
          gold_hash?: string | null
          gold_revision?: string | null
          id?: string
          method: string
          role: string
          rules_version: string
          source_hash?: string | null
          source_revision?: string | null
          supersedes?: string | null
          task_id: string
        }
        Update: {
          analysis_revision?: string | null
          annotation_hash?: string | null
          annotation_ref?: string | null
          artifact_kind?: string
          artifact_ref?: string
          artifact_revision?: string
          axes?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          defects?: string[]
          evidence_ids?: string[]
          gold_hash?: string | null
          gold_revision?: string | null
          id?: string
          method?: string
          role?: string
          rules_version?: string
          source_hash?: string | null
          source_revision?: string | null
          supersedes?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_qualification_supersedes_fkey"
            columns: ["supersedes"]
            isOneToOne: true
            referencedRelation: "content_qualification"
            referencedColumns: ["id"]
          },
        ]
      }
      content_release_approval: {
        Row: {
          approver: string
          approver_role: string
          created_at: string
          id: string
          note: string | null
          qualification_id: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          approver: string
          approver_role: string
          created_at?: string
          id?: string
          note?: string | null
          qualification_id: string
          scope: string
        }
        Update: {
          approver?: string
          approver_role?: string
          created_at?: string
          id?: string
          note?: string | null
          qualification_id?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_release_approval_qualification_id_fkey"
            columns: ["qualification_id"]
            isOneToOne: false
            referencedRelation: "content_qualification"
            referencedColumns: ["id"]
          },
        ]
      }
      content_release_revocation: {
        Row: {
          approval_id: string
          created_at: string
          reason: string
          revoked_by: string
        }
        ComputedFields: never
        Insert: {
          approval_id: string
          created_at?: string
          reason: string
          revoked_by: string
        }
        Update: {
          approval_id?: string
          created_at?: string
          reason?: string
          revoked_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_release_revocation_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: true
            referencedRelation: "content_release_approval"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_analysis_review_rechecks: {
        Row: {
          analysis_id: string
          checked: NonNullable<Json>
          findings: NonNullable<Json>
          id: string
          persona: string
          reason: string
          reviewed_at: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          analysis_id: string
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          persona: string
          reason: string
          reviewed_at?: string
          verdict: string
        }
        Update: {
          analysis_id?: string
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          persona?: string
          reason?: string
          reviewed_at?: string
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_analysis_review_rechecks_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_analysis_reviews: {
        Row: {
          analysis_id: string
          checked: NonNullable<Json>
          findings: NonNullable<Json>
          id: string
          persona: string
          reviewed_at: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          analysis_id: string
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          persona: string
          reviewed_at?: string
          verdict: string
        }
        Update: {
          analysis_id?: string
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          persona?: string
          reviewed_at?: string
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_analysis_reviews_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_cause_probe: {
        Row: {
          analysis_version: number
          answer: number | null
          batch: string
          content: NonNullable<Json>
          flags: NonNullable<Json>
          gen: string
          item_id: string
          kind: string
          loaded_at: string
          probe_id: string
          probe_rev: string
          review: NonNullable<Json>
          state: string
          target_option: number | null
        }
        ComputedFields: never
        Insert: {
          analysis_version: number
          answer?: number | null
          batch: string
          content: NonNullable<Json>
          flags?: NonNullable<Json>
          gen: string
          item_id: string
          kind: string
          loaded_at?: string
          probe_id: string
          probe_rev: string
          review: NonNullable<Json>
          state?: string
          target_option?: number | null
        }
        Update: {
          analysis_version?: number
          answer?: number | null
          batch?: string
          content?: NonNullable<Json>
          flags?: NonNullable<Json>
          gen?: string
          item_id?: string
          kind?: string
          loaded_at?: string
          probe_id?: string
          probe_rev?: string
          review?: NonNullable<Json>
          state?: string
          target_option?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_cause_probe_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_cause_probe_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_check_material: {
        Row: {
          answer: Json | null
          batch: string
          cell: string | null
          content: NonNullable<Json>
          gen: string
          loaded_at: string
          material_id: string
          material_rev: string
          review: NonNullable<Json>
          seq: number
          set_id: string
          state: string
          stratum: string | null
          tool: string
        }
        ComputedFields: never
        Insert: {
          answer?: Json | null
          batch: string
          cell?: string | null
          content: NonNullable<Json>
          gen: string
          loaded_at?: string
          material_id: string
          material_rev: string
          review: NonNullable<Json>
          seq: number
          set_id: string
          state?: string
          stratum?: string | null
          tool: string
        }
        Update: {
          answer?: Json | null
          batch?: string
          cell?: string | null
          content?: NonNullable<Json>
          gen?: string
          loaded_at?: string
          material_id?: string
          material_rev?: string
          review?: NonNullable<Json>
          seq?: number
          set_id?: string
          state?: string
          stratum?: string | null
          tool?: string
        }
        Relationships: []
      }
      csat_dcp_items: {
        Row: {
          answer_key: NonNullable<Json>
          created_at: string
          id: string
          item_role: string
          kind: string
          paragraph_idx: number
          payload: NonNullable<Json>
          ref_id: string
          type: string
          v_level: number | null
        }
        ComputedFields: never
        Insert: {
          answer_key: NonNullable<Json>
          created_at?: string
          id?: string
          item_role?: string
          kind: string
          paragraph_idx: number
          payload: NonNullable<Json>
          ref_id: string
          type: string
          v_level?: number | null
        }
        Update: {
          answer_key?: NonNullable<Json>
          created_at?: string
          id?: string
          item_role?: string
          kind?: string
          paragraph_idx?: number
          payload?: NonNullable<Json>
          ref_id?: string
          type?: string
          v_level?: number | null
        }
        Relationships: []
      }
      csat_drain_runs: {
        Row: {
          args: string | null
          error: string | null
          finished_at: string | null
          id: string
          items_done: number | null
          items_skipped: number | null
          items_total: number | null
          mode: string
          run_by: string | null
          script: string
          stage: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          args?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          items_done?: number | null
          items_skipped?: number | null
          items_total?: number | null
          mode: string
          run_by?: string | null
          script: string
          stage: string
          started_at?: string
          status?: string
        }
        Update: {
          args?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          items_done?: number | null
          items_skipped?: number | null
          items_total?: number | null
          mode?: string
          run_by?: string | null
          script?: string
          stage?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      csat_dx_answer_key: {
        Row: {
          answers: number[]
          exam_id: string
          no: number
          points: number
          source: string
        }
        ComputedFields: never
        Insert: {
          answers: number[]
          exam_id: string
          no: number
          points: number
          source: string
        }
        Update: {
          answers?: number[]
          exam_id?: string
          no?: number
          points?: number
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_answer_key_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_habit_feedback: {
        Row: {
          agreed: boolean
          answered_at: string
          habit_code: string
          snapshot_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agreed: boolean
          answered_at?: string
          habit_code: string
          snapshot_id: string
          user_id: string
        }
        Update: {
          agreed?: boolean
          answered_at?: string
          habit_code?: string
          snapshot_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_habit_feedback_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_snapshot"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_item_attribute: {
        Row: {
          attribute_code: string
          item_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          attribute_code: string
          item_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source: string
          weight: number
        }
        Update: {
          attribute_code?: string
          item_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_item_attribute_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_dx_item_attribute_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_option_trap: {
        Row: {
          analysis_version: number | null
          item_id: string
          option_no: number
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          trap_key: string
        }
        ComputedFields: never
        Insert: {
          analysis_version?: number | null
          item_id: string
          option_no: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          source: string
          trap_key: string
        }
        Update: {
          analysis_version?: number | null
          item_id?: string
          option_no?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          trap_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_option_trap_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_dx_option_trap_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_option_trap_family: {
        Row: {
          agreement: string
          analysis_version: number
          family: string | null
          item_id: string
          judge_a: string
          judge_b: string
          judge_c: string
          loaded_at: string
          option_no: number
          taxonomy_rev: string
          trap_key: string
        }
        ComputedFields: never
        Insert: {
          agreement: string
          analysis_version: number
          family?: string | null
          item_id: string
          judge_a: string
          judge_b: string
          judge_c: string
          loaded_at?: string
          option_no: number
          taxonomy_rev?: string
          trap_key: string
        }
        Update: {
          agreement?: string
          analysis_version?: number
          family?: string | null
          item_id?: string
          judge_a?: string
          judge_b?: string
          judge_c?: string
          loaded_at?: string
          option_no?: number
          taxonomy_rev?: string
          trap_key?: string
        }
        Relationships: []
      }
      csat_dx_pool: {
        Row: {
          active: boolean
          added_at: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          added_at?: string
          item_id: string
        }
        Update: {
          active?: boolean
          added_at?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_pool_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_dx_pool_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_profile_hist: {
        Row: {
          background: NonNullable<Json>
          entered_by: string
          goal_detail: NonNullable<Json>
          goal_type: string
          grade_level: string
          id: string
          user_id: string
          valid_from: string
          weekly_hours: number | null
        }
        ComputedFields: never
        Insert: {
          background?: NonNullable<Json>
          entered_by?: string
          goal_detail?: NonNullable<Json>
          goal_type: string
          grade_level: string
          id?: string
          user_id: string
          valid_from?: string
          weekly_hours?: number | null
        }
        Update: {
          background?: NonNullable<Json>
          entered_by?: string
          goal_detail?: NonNullable<Json>
          goal_type?: string
          grade_level?: string
          id?: string
          user_id?: string
          valid_from?: string
          weekly_hours?: number | null
        }
        Relationships: []
      }
      csat_dx_response: {
        Row: {
          chosen_option: number | null
          confidence: string
          is_correct: boolean
          item_id: string | null
          item_no: number
          session_id: string
        }
        ComputedFields: never
        Insert: {
          chosen_option?: number | null
          confidence?: string
          is_correct: boolean
          item_id?: string | null
          item_no: number
          session_id: string
        }
        Update: {
          chosen_option?: number | null
          confidence?: string
          is_correct?: boolean
          item_id?: string | null
          item_no?: number
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_response_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_dx_response_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_dx_response_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_session: {
        Row: {
          client_key: string
          created_at: string
          entered_by: string
          exam_id: string | null
          grade: number | null
          id: string
          mode: string
          raw_score: number | null
          taken_at: string
          total_minutes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_key: string
          created_at?: string
          entered_by?: string
          exam_id?: string | null
          grade?: number | null
          id?: string
          mode: string
          raw_score?: number | null
          taken_at: string
          total_minutes?: number | null
          user_id: string
        }
        Update: {
          client_key?: string
          created_at?: string
          entered_by?: string
          exam_id?: string | null
          grade?: number | null
          id?: string
          mode?: string
          raw_score?: number | null
          taken_at?: string
          total_minutes?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_session_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_settings: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: number
          note: string | null
          settings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: never
          note?: string | null
          settings: NonNullable<Json>
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: never
          note?: string | null
          settings?: NonNullable<Json>
        }
        Relationships: []
      }
      csat_dx_snapshot: {
        Row: {
          adjusted_score: number | null
          attribute_mastery: NonNullable<Json>
          computed_at: string
          confidence: string
          engine_version: string
          evidence: NonNullable<Json>
          forecast: NonNullable<Json>
          grade_est: number | null
          habit_flags: NonNullable<Json>
          id: string
          inputs_as_of: string
          raw_score: number | null
          recommended_lines: NonNullable<Json>
          session_id: string | null
          settings_id: number | null
          trap_vulnerability: NonNullable<Json>
          trigger: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adjusted_score?: number | null
          attribute_mastery?: NonNullable<Json>
          computed_at?: string
          confidence: string
          engine_version: string
          evidence?: NonNullable<Json>
          forecast?: NonNullable<Json>
          grade_est?: number | null
          habit_flags?: NonNullable<Json>
          id?: string
          inputs_as_of: string
          raw_score?: number | null
          recommended_lines?: NonNullable<Json>
          session_id?: string | null
          settings_id?: number | null
          trap_vulnerability?: NonNullable<Json>
          trigger: string
          user_id: string
        }
        Update: {
          adjusted_score?: number | null
          attribute_mastery?: NonNullable<Json>
          computed_at?: string
          confidence?: string
          engine_version?: string
          evidence?: NonNullable<Json>
          forecast?: NonNullable<Json>
          grade_est?: number | null
          habit_flags?: NonNullable<Json>
          id?: string
          inputs_as_of?: string
          raw_score?: number | null
          recommended_lines?: NonNullable<Json>
          session_id?: string | null
          settings_id?: number | null
          trap_vulnerability?: NonNullable<Json>
          trigger?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_snapshot_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_dx_snapshot_settings_id_fkey"
            columns: ["settings_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_settings"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_dx_trap_family: {
        Row: {
          family: string | null
          note: string | null
          trap_key: string
        }
        ComputedFields: never
        Insert: {
          family?: string | null
          note?: string | null
          trap_key: string
        }
        Update: {
          family?: string | null
          note?: string | null
          trap_key?: string
        }
        Relationships: []
      }
      csat_dx_type_attribute: {
        Row: {
          attribute_code: string
          type_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          attribute_code: string
          type_id: string
          weight: number
        }
        Update: {
          attribute_code?: string
          type_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_dx_type_attribute_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "csat_types"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_ec_ai_run: {
        Row: {
          analyzer_version: string
          canonical_input: NonNullable<Json>
          choice_trap_map: string
          created_at: string
          failure: string | null
          id: number
          input_hash: string
          item_no: number
          model: string
          outcome: string
          output: NonNullable<Json>
          prompt_version: string
          quality_rule_version: string
          round_id: number
          session_id: string
          taxonomy_version: string
        }
        ComputedFields: never
        Insert: {
          analyzer_version: string
          canonical_input: NonNullable<Json>
          choice_trap_map: string
          created_at?: string
          failure?: string | null
          id?: never
          input_hash: string
          item_no: number
          model: string
          outcome: string
          output: NonNullable<Json>
          prompt_version: string
          quality_rule_version: string
          round_id: number
          session_id: string
          taxonomy_version: string
        }
        Update: {
          analyzer_version?: string
          canonical_input?: NonNullable<Json>
          choice_trap_map?: string
          created_at?: string
          failure?: string | null
          id?: never
          input_hash?: string
          item_no?: number
          model?: string
          outcome?: string
          output?: NonNullable<Json>
          prompt_version?: string
          quality_rule_version?: string
          round_id?: number
          session_id?: string
          taxonomy_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_ai_run_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_review_round"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_ai_run_session_id_item_no_fkey"
            columns: ["session_id", "item_no"]
            isOneToOne: false
            referencedRelation: "csat_dx_response"
            referencedColumns: ["session_id", "item_no"]
          },
          {
            foreignKeyName: "csat_ec_ai_run_taxonomy_version_fkey"
            columns: ["taxonomy_version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_boundary: {
        Row: {
          boundary_key: string
          code_a: string
          code_b: string
          created_at: string
          decision_note: string
          probe_key: string | null
          provenance: NonNullable<Json>
          status: string
          version: string
        }
        ComputedFields: never
        Insert: {
          boundary_key: string
          code_a: string
          code_b: string
          created_at?: string
          decision_note: string
          probe_key?: string | null
          provenance?: NonNullable<Json>
          status: string
          version: string
        }
        Update: {
          boundary_key?: string
          code_a?: string
          code_b?: string
          created_at?: string
          decision_note?: string
          probe_key?: string | null
          provenance?: NonNullable<Json>
          status?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_boundary_version_code_a_fkey"
            columns: ["version", "code_a"]
            isOneToOne: false
            referencedRelation: "csat_ec_code"
            referencedColumns: ["version", "code"]
          },
          {
            foreignKeyName: "csat_ec_boundary_version_code_b_fkey"
            columns: ["version", "code_b"]
            isOneToOne: false
            referencedRelation: "csat_ec_code"
            referencedColumns: ["version", "code"]
          },
          {
            foreignKeyName: "csat_ec_boundary_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_boundary_signal: {
        Row: {
          ai_run_id: number | null
          boundary_key: string
          boundary_status: string
          created_at: string
          detector_version: string | null
          evidence_ids: string[]
          id: number
          item_no: number
          judgment_id: number | null
          probe_required: boolean
          session_id: string
          source: string
          taxonomy_version: string
        }
        ComputedFields: never
        Insert: {
          ai_run_id?: number | null
          boundary_key: string
          boundary_status: string
          created_at?: string
          detector_version?: string | null
          evidence_ids?: string[]
          id?: never
          item_no: number
          judgment_id?: number | null
          probe_required: boolean
          session_id: string
          source: string
          taxonomy_version: string
        }
        Update: {
          ai_run_id?: number | null
          boundary_key?: string
          boundary_status?: string
          created_at?: string
          detector_version?: string | null
          evidence_ids?: string[]
          id?: never
          item_no?: number
          judgment_id?: number | null
          probe_required?: boolean
          session_id?: string
          source?: string
          taxonomy_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_boundary_signal_ai_run_id_fkey"
            columns: ["ai_run_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_ai_run"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_boundary_signal_judgment_id_fkey"
            columns: ["judgment_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_judgment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_boundary_signal_session_id_item_no_fkey"
            columns: ["session_id", "item_no"]
            isOneToOne: false
            referencedRelation: "csat_dx_response"
            referencedColumns: ["session_id", "item_no"]
          },
          {
            foreignKeyName: "csat_ec_boundary_signal_taxonomy_version_boundary_key_fkey"
            columns: ["taxonomy_version", "boundary_key"]
            isOneToOne: false
            referencedRelation: "csat_ec_boundary"
            referencedColumns: ["version", "boundary_key"]
          },
        ]
      }
      csat_ec_boundary_signal_retraction: {
        Row: {
          created_at: string
          reason: string
          run_id: number
          signal_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason: string
          run_id: number
          signal_id: number
        }
        Update: {
          created_at?: string
          reason?: string
          run_id?: number
          signal_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_boundary_signal_retraction_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_detector_run"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_boundary_signal_retraction_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: true
            referencedRelation: "csat_ec_boundary_signal"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_ec_capture_session: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closed_reason: string | null
          completed_at: string | null
          config: NonNullable<Json>
          counts: Json | null
          evidence_eligible: boolean
          exam_id: string
          item_ids: string[]
          opened_at: string | null
          required_at: string
          seal: Json | null
          session_id: string
          status: string
          targets: number[]
          taxonomy_version: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          completed_at?: string | null
          config: NonNullable<Json>
          counts?: Json | null
          evidence_eligible: boolean
          exam_id: string
          item_ids: string[]
          opened_at?: string | null
          required_at?: string
          seal?: Json | null
          session_id: string
          status?: string
          targets?: number[]
          taxonomy_version: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          completed_at?: string | null
          config?: NonNullable<Json>
          counts?: Json | null
          evidence_eligible?: boolean
          exam_id?: string
          item_ids?: string[]
          opened_at?: string | null
          required_at?: string
          seal?: Json | null
          session_id?: string
          status?: string
          targets?: number[]
          taxonomy_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_capture_session_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_capture_session_taxonomy_version_fkey"
            columns: ["taxonomy_version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_capture_tombstone: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closed_reason: string | null
          deleted_at: string
          exam_id: string
          id: number
          item_ids: string[]
          prior_status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          deleted_at?: string
          exam_id: string
          id?: never
          item_ids: string[]
          prior_status: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          deleted_at?: string
          exam_id?: string
          id?: never
          item_ids?: string[]
          prior_status?: string
        }
        Relationships: []
      }
      csat_ec_claim: {
        Row: {
          ai_run_id: number | null
          code: string | null
          confidence: string | null
          created_at: string
          evidence: NonNullable<Json>
          id: string
          item_input_hash: string | null
          item_no: number
          role: string
          session_id: string
          source: string
          student_group: string | null
          supersedes_id: string | null
          taxonomy_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_run_id?: number | null
          code?: string | null
          confidence?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          item_input_hash?: string | null
          item_no: number
          role: string
          session_id: string
          source: string
          student_group?: string | null
          supersedes_id?: string | null
          taxonomy_version: string
          user_id: string
        }
        Update: {
          ai_run_id?: number | null
          code?: string | null
          confidence?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          item_input_hash?: string | null
          item_no?: number
          role?: string
          session_id?: string
          source?: string
          student_group?: string | null
          supersedes_id?: string | null
          taxonomy_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_claim_ai_run_id_fkey"
            columns: ["ai_run_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_ai_run"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_claim_session_id_item_no_fkey"
            columns: ["session_id", "item_no"]
            isOneToOne: false
            referencedRelation: "csat_dx_response"
            referencedColumns: ["session_id", "item_no"]
          },
          {
            foreignKeyName: "csat_ec_claim_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_claim"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_claim_taxonomy_version_code_fkey"
            columns: ["taxonomy_version", "code"]
            isOneToOne: false
            referencedRelation: "csat_ec_code"
            referencedColumns: ["version", "code"]
          },
          {
            foreignKeyName: "csat_ec_claim_taxonomy_version_fkey"
            columns: ["taxonomy_version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_code: {
        Row: {
          axis: string
          code: string
          definition: string
          exclusion: string
          inclusion: string
          label: string
          status: string
          student_group: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          axis: string
          code: string
          definition: string
          exclusion: string
          inclusion: string
          label: string
          status?: string
          student_group?: string | null
          version: string
        }
        Update: {
          axis?: string
          code?: string
          definition?: string
          exclusion?: string
          inclusion?: string
          label?: string
          status?: string
          student_group?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_code_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_detector_rule: {
        Row: {
          assigned_meaning_patterns: string[]
          created_at: string
          detector_version: string
          no_meaning_patterns: string[]
          note: string
        }
        ComputedFields: never
        Insert: {
          assigned_meaning_patterns: string[]
          created_at?: string
          detector_version: string
          no_meaning_patterns: string[]
          note: string
        }
        Update: {
          assigned_meaning_patterns?: string[]
          created_at?: string
          detector_version?: string
          no_meaning_patterns?: string[]
          note?: string
        }
        Relationships: []
      }
      csat_ec_detector_run: {
        Row: {
          boundary_keys: string[]
          created_at: string
          detector_version: string
          id: number
          input_evidence_ids: string[]
          item_no: number
          probe_boundary_key: string | null
          result: string
          session_id: string
          taxonomy_version: string | null
          trigger_evidence_id: string | null
        }
        ComputedFields: never
        Insert: {
          boundary_keys?: string[]
          created_at?: string
          detector_version: string
          id?: never
          input_evidence_ids?: string[]
          item_no: number
          probe_boundary_key?: string | null
          result: string
          session_id: string
          taxonomy_version?: string | null
          trigger_evidence_id?: string | null
        }
        Update: {
          boundary_keys?: string[]
          created_at?: string
          detector_version?: string
          id?: never
          input_evidence_ids?: string[]
          item_no?: number
          probe_boundary_key?: string | null
          result?: string
          session_id?: string
          taxonomy_version?: string | null
          trigger_evidence_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_detector_run_session_id_item_no_fkey"
            columns: ["session_id", "item_no"]
            isOneToOne: false
            referencedRelation: "csat_dx_response"
            referencedColumns: ["session_id", "item_no"]
          },
          {
            foreignKeyName: "csat_ec_detector_run_taxonomy_version_fkey"
            columns: ["taxonomy_version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_judgment: {
        Row: {
          candidate_codes: string[]
          claim_id: string | null
          contributing_codes: string[]
          created_at: string
          excluded_axes: string[]
          id: number
          independent: boolean
          item_no: number
          note: string
          outcome: string | null
          phase: string
          primary_code: string | null
          reviewer_key: string
          round_id: number
          session_id: string
          taxonomy_version: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_codes?: string[]
          claim_id?: string | null
          contributing_codes?: string[]
          created_at?: string
          excluded_axes?: string[]
          id?: never
          independent?: boolean
          item_no: number
          note: string
          outcome?: string | null
          phase: string
          primary_code?: string | null
          reviewer_key: string
          round_id: number
          session_id: string
          taxonomy_version: string
          verdict?: string | null
        }
        Update: {
          candidate_codes?: string[]
          claim_id?: string | null
          contributing_codes?: string[]
          created_at?: string
          excluded_axes?: string[]
          id?: never
          independent?: boolean
          item_no?: number
          note?: string
          outcome?: string | null
          phase?: string
          primary_code?: string | null
          reviewer_key?: string
          round_id?: number
          session_id?: string
          taxonomy_version?: string
          verdict?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_judgment_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_claim"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_judgment_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_review_round"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_ec_judgment_round_id_reviewer_key_fkey"
            columns: ["round_id", "reviewer_key"]
            isOneToOne: false
            referencedRelation: "csat_ec_review_assignment"
            referencedColumns: ["round_id", "reviewer_key"]
          },
          {
            foreignKeyName: "csat_ec_judgment_session_id_item_no_fkey"
            columns: ["session_id", "item_no"]
            isOneToOne: false
            referencedRelation: "csat_dx_response"
            referencedColumns: ["session_id", "item_no"]
          },
          {
            foreignKeyName: "csat_ec_judgment_taxonomy_version_fkey"
            columns: ["taxonomy_version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
          {
            foreignKeyName: "csat_ec_judgment_taxonomy_version_primary_code_fkey"
            columns: ["taxonomy_version", "primary_code"]
            isOneToOne: false
            referencedRelation: "csat_ec_code"
            referencedColumns: ["version", "code"]
          },
        ]
      }
      csat_ec_process_evidence: {
        Row: {
          created_at: string
          id: string
          item_input_hash: string
          item_no: number
          kind: string
          session_id: string
          supersedes_id: string | null
          user_id: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_input_hash: string
          item_no: number
          kind: string
          session_id: string
          supersedes_id?: string | null
          user_id: string
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          item_input_hash?: string
          item_no?: number
          kind?: string
          session_id?: string
          supersedes_id?: string | null
          user_id?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_process_evidence_session_id_item_no_fkey"
            columns: ["session_id", "item_no"]
            isOneToOne: false
            referencedRelation: "csat_dx_response"
            referencedColumns: ["session_id", "item_no"]
          },
          {
            foreignKeyName: "csat_ec_process_evidence_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_process_evidence"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_ec_reveal_outbox: {
        Row: {
          created_at: string
          done_at: string | null
          id: number
          kind: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          id?: never
          kind: string
          session_id: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          id?: never
          kind?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_reveal_outbox_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_ec_review_assignment: {
        Row: {
          created_at: string
          pre_disclosed_items: string[]
          reviewer_id: string | null
          reviewer_key: string
          round_id: number
          slot: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          pre_disclosed_items?: string[]
          reviewer_id?: string | null
          reviewer_key: string
          round_id: number
          slot: string
        }
        Update: {
          created_at?: string
          pre_disclosed_items?: string[]
          reviewer_id?: string | null
          reviewer_key?: string
          round_id?: number
          slot?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_review_assignment_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "csat_ec_review_round"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_ec_review_round: {
        Row: {
          adjudication_at: string | null
          blind_started_at: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          choice_trap_map: string
          closed_at: string | null
          created_at: string
          created_by: string | null
          eligibility: NonNullable<Json>
          evidence_profile: string
          id: number
          quality_rule_version: string
          revealed_at: string | null
          status: string
          targets: NonNullable<Json>
          targets_hash: string | null
          taxonomy_version: string
        }
        ComputedFields: never
        Insert: {
          adjudication_at?: string | null
          blind_started_at?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          choice_trap_map: string
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          eligibility: NonNullable<Json>
          evidence_profile?: string
          id?: never
          quality_rule_version: string
          revealed_at?: string | null
          status?: string
          targets?: NonNullable<Json>
          targets_hash?: string | null
          taxonomy_version: string
        }
        Update: {
          adjudication_at?: string | null
          blind_started_at?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          choice_trap_map?: string
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          eligibility?: NonNullable<Json>
          evidence_profile?: string
          id?: never
          quality_rule_version?: string
          revealed_at?: string | null
          status?: string
          targets?: NonNullable<Json>
          targets_hash?: string | null
          taxonomy_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_review_round_taxonomy_version_fkey"
            columns: ["taxonomy_version"]
            isOneToOne: false
            referencedRelation: "csat_ec_taxonomy_version"
            referencedColumns: ["version"]
          },
        ]
      }
      csat_ec_session_confirmation: {
        Row: {
          answers_hash: string
          created_at: string
          judged_each: boolean
          revision: number
          session_id: string
          took_exam: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers_hash: string
          created_at?: string
          judged_each: boolean
          revision: number
          session_id: string
          took_exam: boolean
          user_id: string
        }
        Update: {
          answers_hash?: string
          created_at?: string
          judged_each?: boolean
          revision?: number
          session_id?: string
          took_exam?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_ec_session_confirmation_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_ec_taxonomy_version: {
        Row: {
          created_at: string
          definitions_hash: string | null
          note: string | null
          sealed_at: string | null
          status: string
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          definitions_hash?: string | null
          note?: string | null
          sealed_at?: string | null
          status?: string
          version: string
        }
        Update: {
          created_at?: string
          definitions_hash?: string | null
          note?: string | null
          sealed_at?: string | null
          status?: string
          version?: string
        }
        Relationships: []
      }
      csat_exams: {
        Row: {
          created_at: string
          diagnosis_ready: boolean
          exam_year: number
          form: string | null
          grade: number
          has_answer_key: boolean
          id: string
          item_count: number
          kind: string
          label: string
          listening_end: number
          month: number
          official_grade1_ratio: number | null
          official_stats_source: string | null
          organizer: string
          paper_form: string | null
          source_note: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          diagnosis_ready?: boolean
          exam_year: number
          form?: string | null
          grade?: number
          has_answer_key?: boolean
          id: string
          item_count?: number
          kind: string
          label: string
          listening_end?: number
          month: number
          official_grade1_ratio?: number | null
          official_stats_source?: string | null
          organizer?: string
          paper_form?: string | null
          source_note?: string | null
          year: number
        }
        Update: {
          created_at?: string
          diagnosis_ready?: boolean
          exam_year?: number
          form?: string | null
          grade?: number
          has_answer_key?: boolean
          id?: string
          item_count?: number
          kind?: string
          label?: string
          listening_end?: number
          month?: number
          official_grade1_ratio?: number | null
          official_stats_source?: string | null
          organizer?: string
          paper_form?: string | null
          source_note?: string | null
          year?: number
        }
        Relationships: []
      }
      csat_goal_basis: {
        Row: {
          basis: string
          client_key: string
          created_at: string
          id: number
          kind: string
          suggested: string | null
          target_date: string | null
          target_grade: number | null
          user_id: string
          weekly_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          basis: string
          client_key: string
          created_at?: string
          id?: never
          kind: string
          suggested?: string | null
          target_date?: string | null
          target_grade?: number | null
          user_id: string
          weekly_minutes?: number | null
        }
        Update: {
          basis?: string
          client_key?: string
          created_at?: string
          id?: never
          kind?: string
          suggested?: string | null
          target_date?: string | null
          target_grade?: number | null
          user_id?: string
          weekly_minutes?: number | null
        }
        Relationships: []
      }
      csat_goal_check: {
        Row: {
          cell: string
          created_at: string
          due_on: string
          id: number
          items: NonNullable<Json>
          kind: string
          method: string | null
          plan_id: number | null
          resolved_at: string | null
          result: Json | null
          short_of_items: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cell: string
          created_at?: string
          due_on: string
          id?: never
          items?: NonNullable<Json>
          kind: string
          method?: string | null
          plan_id?: number | null
          resolved_at?: string | null
          result?: Json | null
          short_of_items?: boolean
          user_id: string
        }
        Update: {
          cell?: string
          created_at?: string
          due_on?: string
          id?: never
          items?: NonNullable<Json>
          kind?: string
          method?: string | null
          plan_id?: number | null
          resolved_at?: string | null
          result?: Json | null
          short_of_items?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_goal_check_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "csat_goal_plan"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_goal_choice: {
        Row: {
          cell: string | null
          created_at: string
          field: string
          from_value: Json | null
          id: number
          offered: Json | null
          plan_id: number | null
          to_value: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cell?: string | null
          created_at?: string
          field: string
          from_value?: Json | null
          id?: never
          offered?: Json | null
          plan_id?: number | null
          to_value?: Json | null
          user_id: string
        }
        Update: {
          cell?: string | null
          created_at?: string
          field?: string
          from_value?: Json | null
          id?: never
          offered?: Json | null
          plan_id?: number | null
          to_value?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_goal_choice_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "csat_goal_plan"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_goal_done: {
        Row: {
          cell: string
          created_at: string
          done: boolean
          id: number
          plan_id: number | null
          user_id: string
          week: number
        }
        ComputedFields: never
        Insert: {
          cell: string
          created_at?: string
          done: boolean
          id?: never
          plan_id?: number | null
          user_id: string
          week: number
        }
        Update: {
          cell?: string
          created_at?: string
          done?: boolean
          id?: never
          plan_id?: number | null
          user_id?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_goal_done_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "csat_goal_plan"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_goal_plan: {
        Row: {
          allocation: NonNullable<Json>
          as_of: string
          canon_rev: string
          client_key: string
          created_at: string
          gap: NonNullable<Json>
          goal: NonNullable<Json>
          goal_version_id: number | null
          id: number
          lines: NonNullable<Json>
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allocation: NonNullable<Json>
          as_of: string
          canon_rev: string
          client_key: string
          created_at?: string
          gap: NonNullable<Json>
          goal: NonNullable<Json>
          goal_version_id?: number | null
          id?: never
          lines: NonNullable<Json>
          reason: string
          user_id: string
        }
        Update: {
          allocation?: NonNullable<Json>
          as_of?: string
          canon_rev?: string
          client_key?: string
          created_at?: string
          gap?: NonNullable<Json>
          goal?: NonNullable<Json>
          goal_version_id?: number | null
          id?: never
          lines?: NonNullable<Json>
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      csat_goal_response_mark: {
        Row: {
          created_at: string
          item_no: number
          seen_before: boolean
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_no: number
          seen_before?: boolean
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          item_no?: number
          seen_before?: boolean
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_goal_response_mark_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_goal_score_record: {
        Row: {
          client_key: string
          created_at: string
          exam_id: string | null
          exam_label: string
          grade: number | null
          id: string
          listening_score: number | null
          reading_score: number | null
          taken_at: string
          taken_time: string | null
          total_score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_key: string
          created_at?: string
          exam_id?: string | null
          exam_label: string
          grade?: number | null
          id?: string
          listening_score?: number | null
          reading_score?: number | null
          taken_at: string
          taken_time?: string | null
          total_score?: number | null
          user_id: string
        }
        Update: {
          client_key?: string
          created_at?: string
          exam_id?: string | null
          exam_label?: string
          grade?: number | null
          id?: string
          listening_score?: number | null
          reading_score?: number | null
          taken_at?: string
          taken_time?: string | null
          total_score?: number | null
          user_id?: string
        }
        Relationships: []
      }
      csat_goal_session_meta: {
        Row: {
          created_at: string
          marks_asked: boolean
          report_grade: number | null
          report_raw_score: number | null
          scope: string
          session_id: string
          solved_through: number | null
          taken_time: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          marks_asked?: boolean
          report_grade?: number | null
          report_raw_score?: number | null
          scope?: string
          session_id: string
          solved_through?: number | null
          taken_time?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          marks_asked?: boolean
          report_grade?: number | null
          report_raw_score?: number | null
          scope?: string
          session_id?: string
          solved_through?: number | null
          taken_time?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_goal_session_meta_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "csat_dx_session"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_goal_short_check: {
        Row: {
          cell: string | null
          client_key: string
          created_at: string
          entered_at: string
          id: number
          material_rev: string
          method_chosen: string | null
          method_chosen_at: string | null
          methods_offered: Json | null
          offered: Json | null
          prior_id: number | null
          recheck_on: string | null
          responses: NonNullable<Json>
          result: Json | null
          set_id: string
          skipped_at: string | null
          taken_at: string
          tool: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cell?: string | null
          client_key: string
          created_at?: string
          entered_at?: string
          id?: never
          material_rev: string
          method_chosen?: string | null
          method_chosen_at?: string | null
          methods_offered?: Json | null
          offered?: Json | null
          prior_id?: number | null
          recheck_on?: string | null
          responses?: NonNullable<Json>
          result?: Json | null
          set_id: string
          skipped_at?: string | null
          taken_at: string
          tool: string
          user_id: string
        }
        Update: {
          cell?: string | null
          client_key?: string
          created_at?: string
          entered_at?: string
          id?: never
          material_rev?: string
          method_chosen?: string | null
          method_chosen_at?: string | null
          methods_offered?: Json | null
          offered?: Json | null
          prior_id?: number | null
          recheck_on?: string | null
          responses?: NonNullable<Json>
          result?: Json | null
          set_id?: string
          skipped_at?: string | null
          taken_at?: string
          tool?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_goal_short_check_prior_id_fkey"
            columns: ["prior_id"]
            isOneToOne: false
            referencedRelation: "csat_goal_short_check"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_independent_reviews: {
        Row: {
          analysis_hash: string | null
          analysis_id: string
          checked: NonNullable<Json>
          findings: NonNullable<Json>
          id: string
          item_answer_hash: string | null
          item_input_hash: string | null
          persona: string
          review_run_id: string
          reviewed_at: string | null
          units_hash: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          analysis_hash?: string | null
          analysis_id: string
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          item_answer_hash?: string | null
          item_input_hash?: string | null
          persona: string
          review_run_id: string
          reviewed_at?: string | null
          units_hash?: string | null
          verdict: string
        }
        Update: {
          analysis_hash?: string | null
          analysis_id?: string
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          item_answer_hash?: string | null
          item_input_hash?: string | null
          persona?: string
          review_run_id?: string
          reviewed_at?: string | null
          units_hash?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_independent_reviews_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_independent_reviews_review_run_id_fkey"
            columns: ["review_run_id"]
            isOneToOne: false
            referencedRelation: "csat_review_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_analyses: {
        Row: {
          analyst_run: string | null
          answer_locus: Json | null
          answer_unknown: boolean
          body_recovered: boolean
          choice_analysis: NonNullable<Json>
          created_at: string
          design_intent: string
          difficulty: Json | null
          id: string
          item_id: string
          measured_ability: string
          required_vocab: string[]
          solve_procedure: NonNullable<Json>
          source: string
          status: string
          time_budget_sec: number | null
          units_hash: string | null
          units_version: number | null
          updated_at: string
          version: number
          csat_analysis_hash: string | null
          csat_valid_review_personas_row: string[] | null
        }
        ComputedFields: "csat_analysis_hash" | "csat_valid_review_personas_row"
        Insert: {
          analyst_run?: string | null
          answer_locus?: Json | null
          answer_unknown?: boolean
          body_recovered?: boolean
          choice_analysis?: NonNullable<Json>
          created_at?: string
          design_intent: string
          difficulty?: Json | null
          id?: string
          item_id: string
          measured_ability: string
          required_vocab?: string[]
          solve_procedure?: NonNullable<Json>
          source?: string
          status?: string
          time_budget_sec?: number | null
          units_hash?: string | null
          units_version?: number | null
          updated_at?: string
          version?: number
        }
        Update: {
          analyst_run?: string | null
          answer_locus?: Json | null
          answer_unknown?: boolean
          body_recovered?: boolean
          choice_analysis?: NonNullable<Json>
          created_at?: string
          design_intent?: string
          difficulty?: Json | null
          id?: string
          item_id?: string
          measured_ability?: string
          required_vocab?: string[]
          solve_procedure?: NonNullable<Json>
          source?: string
          status?: string
          time_budget_sec?: number | null
          units_hash?: string | null
          units_version?: number | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_analyses_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_analyses_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_attempts: {
        Row: {
          dcp_item_id: string | null
          error_cause: string | null
          goal_id: string | null
          goal_revision: number | null
          id: string
          is_correct: boolean
          item_role: string | null
          question_id: string | null
          responded_at: string
          text_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dcp_item_id?: string | null
          error_cause?: string | null
          goal_id?: string | null
          goal_revision?: number | null
          id?: string
          is_correct: boolean
          item_role?: string | null
          question_id?: string | null
          responded_at?: string
          text_id?: string | null
          user_id: string
        }
        Update: {
          dcp_item_id?: string | null
          error_cause?: string | null
          goal_id?: string | null
          goal_revision?: number | null
          id?: string
          is_correct?: boolean
          item_role?: string | null
          question_id?: string | null
          responded_at?: string
          text_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_attempts_dcp_item_id_fkey"
            columns: ["dcp_item_id"]
            isOneToOne: false
            referencedRelation: "csat_dcp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_attempts_goal_revision_fkey"
            columns: ["goal_id", "goal_revision"]
            isOneToOne: false
            referencedRelation: "reading_goal_revision"
            referencedColumns: ["goal_id", "revision"]
          },
          {
            foreignKeyName: "csat_item_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_chart_data: {
        Row: {
          chart_text: string
          chart_title: string | null
          chart_type: string | null
          data: NonNullable<Json>
          embed: string
          item_id: string
          loaded_at: string
          method: string
          notes: string | null
          partial: boolean
          source: string
          unit: string | null
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          chart_text: string
          chart_title?: string | null
          chart_type?: string | null
          data: NonNullable<Json>
          embed: string
          item_id: string
          loaded_at?: string
          method: string
          notes?: string | null
          partial?: boolean
          source?: string
          unit?: string | null
          verified: boolean
        }
        Update: {
          chart_text?: string
          chart_title?: string | null
          chart_type?: string | null
          data?: NonNullable<Json>
          embed?: string
          item_id?: string
          loaded_at?: string
          method?: string
          notes?: string | null
          partial?: boolean
          source?: string
          unit?: string | null
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_chart_data_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_chart_data_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_difficulty_index: {
        Row: {
          analysis_id: string
          analysis_version: number
          clause_per_sent: number | null
          computed_at: string
          driver_categories: string[] | null
          drivers_mapped: Json | null
          item_id: string
          method_version: string
          modifier_len: number | null
          observed_source: string
          observed_wrong_rate: number | null
          sent_long_share: number | null
          sent_n: number | null
          sent_words_mean: number | null
          sent_words_p90: number | null
          sentence_level: number | null
          sentence_score: number | null
          sentence_source: string | null
          vocab_cov95_rank: number | null
          vocab_level: number | null
          vocab_req_beyond5k: number | null
          vocab_req_level: number | null
          vocab_req_level_beyond5k: number | null
          vocab_req_level_n: number | null
          vocab_req_level_p80: number | null
          vocab_req_level_unmatched: number | null
          vocab_req_matched: number | null
          vocab_req_n: number | null
          vocab_req_p80: number | null
          vocab_tokens: number | null
          vocab_tokens_matched: number | null
        }
        ComputedFields: never
        Insert: {
          analysis_id: string
          analysis_version: number
          clause_per_sent?: number | null
          computed_at?: string
          driver_categories?: string[] | null
          drivers_mapped?: Json | null
          item_id: string
          method_version: string
          modifier_len?: number | null
          observed_source?: string
          observed_wrong_rate?: number | null
          sent_long_share?: number | null
          sent_n?: number | null
          sent_words_mean?: number | null
          sent_words_p90?: number | null
          sentence_level?: number | null
          sentence_score?: number | null
          sentence_source?: string | null
          vocab_cov95_rank?: number | null
          vocab_level?: number | null
          vocab_req_beyond5k?: number | null
          vocab_req_level?: number | null
          vocab_req_level_beyond5k?: number | null
          vocab_req_level_n?: number | null
          vocab_req_level_p80?: number | null
          vocab_req_level_unmatched?: number | null
          vocab_req_matched?: number | null
          vocab_req_n?: number | null
          vocab_req_p80?: number | null
          vocab_tokens?: number | null
          vocab_tokens_matched?: number | null
        }
        Update: {
          analysis_id?: string
          analysis_version?: number
          clause_per_sent?: number | null
          computed_at?: string
          driver_categories?: string[] | null
          drivers_mapped?: Json | null
          item_id?: string
          method_version?: string
          modifier_len?: number | null
          observed_source?: string
          observed_wrong_rate?: number | null
          sent_long_share?: number | null
          sent_n?: number | null
          sent_words_mean?: number | null
          sent_words_p90?: number | null
          sentence_level?: number | null
          sentence_score?: number | null
          sentence_source?: string | null
          vocab_cov95_rank?: number | null
          vocab_level?: number | null
          vocab_req_beyond5k?: number | null
          vocab_req_level?: number | null
          vocab_req_level_beyond5k?: number | null
          vocab_req_level_n?: number | null
          vocab_req_level_p80?: number | null
          vocab_req_level_unmatched?: number | null
          vocab_req_matched?: number | null
          vocab_req_n?: number | null
          vocab_req_p80?: number | null
          vocab_tokens?: number | null
          vocab_tokens_matched?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_difficulty_index_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_difficulty_index_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_difficulty_index_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_genre: {
        Row: {
          abstraction: string | null
          field: string | null
          item_id: string
          judged_at: string
          mode: string | null
          register: string | null
          rubric: string
          source: string
          words: number | null
        }
        ComputedFields: never
        Insert: {
          abstraction?: string | null
          field?: string | null
          item_id: string
          judged_at?: string
          mode?: string | null
          register?: string | null
          rubric: string
          source: string
          words?: number | null
        }
        Update: {
          abstraction?: string | null
          field?: string | null
          item_id?: string
          judged_at?: string
          mode?: string | null
          register?: string | null
          rubric?: string
          source?: string
          words?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_genre_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_genre_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_response_stats: {
        Row: {
          answer: number | null
          choice_rates: number[]
          correct_rate: number
          difficulty: string | null
          exam_id: string
          no: number
          paper_form: string | null
          points: number | null
          retrieved_at: string
          source_exam_ref: string | null
          source_id: string
          unreported_choice_rate: number | null
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          answer?: number | null
          choice_rates: number[]
          correct_rate: number
          difficulty?: string | null
          exam_id: string
          no: number
          paper_form?: string | null
          points?: number | null
          retrieved_at: string
          source_exam_ref?: string | null
          source_id: string
          unreported_choice_rate?: number | null
          verified?: boolean
        }
        Update: {
          answer?: number | null
          choice_rates?: number[]
          correct_rate?: number
          difficulty?: string | null
          exam_id?: string
          no?: number
          paper_form?: string | null
          points?: number | null
          retrieved_at?: string
          source_exam_ref?: string | null
          source_id?: string
          unreported_choice_rate?: number | null
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_response_stats_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_reviews: {
        Row: {
          blind_answer: number | null
          checked: NonNullable<Json>
          findings: NonNullable<Json>
          id: string
          item_id: string
          persona: string
          reviewed_at: string
          reviewed_digest: string | null
          reviewer_model: string | null
          reviewer_session: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          blind_answer?: number | null
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          item_id: string
          persona: string
          reviewed_at?: string
          reviewed_digest?: string | null
          reviewer_model?: string | null
          reviewer_session?: string | null
          verdict: string
        }
        Update: {
          blind_answer?: number | null
          checked?: NonNullable<Json>
          findings?: NonNullable<Json>
          id?: string
          item_id?: string
          persona?: string
          reviewed_at?: string
          reviewed_digest?: string | null
          reviewer_model?: string | null
          reviewer_session?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_reviews_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_dcp_items"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_skeletons: {
        Row: {
          built_at: string
          data: NonNullable<Json>
          exam_id: string
          exam_label: string
          item_id: string
          source_hash: string
        }
        ComputedFields: never
        Insert: {
          built_at?: string
          data: NonNullable<Json>
          exam_id: string
          exam_label: string
          item_id: string
          source_hash: string
        }
        Update: {
          built_at?: string
          data?: NonNullable<Json>
          exam_id?: string
          exam_label?: string
          item_id?: string
          source_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_skeletons_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_skeletons_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_skeletons_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_skeletons_s17_bk: {
        Row: {
          backed_up_at: string | null
          built_at: string | null
          data: Json | null
          exam_id: string | null
          exam_label: string | null
          item_id: string | null
          source_hash: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          built_at?: string | null
          data?: Json | null
          exam_id?: string | null
          exam_label?: string | null
          item_id?: string | null
          source_hash?: string | null
        }
        Update: {
          backed_up_at?: string | null
          built_at?: string | null
          data?: Json | null
          exam_id?: string | null
          exam_label?: string | null
          item_id?: string | null
          source_hash?: string | null
        }
        Relationships: []
      }
      csat_item_state: {
        Row: {
          item_id: string
          reason: string | null
          reason_code: string
          run_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          reason?: string | null
          reason_code: string
          run_id?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          item_id?: string
          reason?: string | null
          reason_code?: string
          run_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_state_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_dcp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_state_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "csat_drain_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_item_units: {
        Row: {
          created_at: string
          input_hash: string
          item_id: string
          units: NonNullable<Json>
          units_hash: string
          units_version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          input_hash: string
          item_id: string
          units: NonNullable<Json>
          units_hash: string
          units_version: number
        }
        Update: {
          created_at?: string
          input_hash?: string
          item_id?: string
          units?: NonNullable<Json>
          units_hash?: string
          units_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_item_units_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_item_units_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_items: {
        Row: {
          answer: number | null
          answers: number[] | null
          body_ok: boolean
          choices: Json | null
          created_at: string
          ebs_linked: boolean | null
          exam_id: string
          high_score: boolean
          id: string
          in_scope: boolean
          no: number
          official_error_rate: number | null
          passage: string | null
          points: number | null
          raw_block: string | null
          section: string
          stem: string
          type_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: number | null
          answers?: number[] | null
          body_ok?: boolean
          choices?: Json | null
          created_at?: string
          ebs_linked?: boolean | null
          exam_id: string
          high_score?: boolean
          id: string
          in_scope?: boolean
          no: number
          official_error_rate?: number | null
          passage?: string | null
          points?: number | null
          raw_block?: string | null
          section: string
          stem: string
          type_id?: string | null
        }
        Update: {
          answer?: number | null
          answers?: number[] | null
          body_ok?: boolean
          choices?: Json | null
          created_at?: string
          ebs_linked?: boolean | null
          exam_id?: string
          high_score?: boolean
          id?: string
          in_scope?: boolean
          no?: number
          official_error_rate?: number | null
          passage?: string | null
          points?: number | null
          raw_block?: string | null
          section?: string
          stem?: string
          type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_items_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_items_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "csat_types"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_items_s12_untyped_fix_20261115_bk: {
        Row: {
          answer: number | null
          answers: number[] | null
          backed_up_at: string | null
          body_ok: boolean | null
          choices: Json | null
          created_at: string | null
          ebs_linked: boolean | null
          exam_id: string | null
          high_score: boolean | null
          id: string | null
          in_scope: boolean | null
          no: number | null
          official_error_rate: number | null
          passage: string | null
          points: number | null
          raw_block: string | null
          section: string | null
          stem: string | null
          type_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: number | null
          answers?: number[] | null
          backed_up_at?: string | null
          body_ok?: boolean | null
          choices?: Json | null
          created_at?: string | null
          ebs_linked?: boolean | null
          exam_id?: string | null
          high_score?: boolean | null
          id?: string | null
          in_scope?: boolean | null
          no?: number | null
          official_error_rate?: number | null
          passage?: string | null
          points?: number | null
          raw_block?: string | null
          section?: string | null
          stem?: string | null
          type_id?: string | null
        }
        Update: {
          answer?: number | null
          answers?: number[] | null
          backed_up_at?: string | null
          body_ok?: boolean | null
          choices?: Json | null
          created_at?: string | null
          ebs_linked?: boolean | null
          exam_id?: string | null
          high_score?: boolean | null
          id?: string | null
          in_scope?: boolean | null
          no?: number | null
          official_error_rate?: number | null
          passage?: string | null
          points?: number | null
          raw_block?: string | null
          section?: string | null
          stem?: string | null
          type_id?: string | null
        }
        Relationships: []
      }
      csat_items_s17_body_ok_bk: {
        Row: {
          backed_up_at: string | null
          body_ok: boolean | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          body_ok?: boolean | null
          id?: string | null
        }
        Update: {
          backed_up_at?: string | null
          body_ok?: boolean | null
          id?: string | null
        }
        Relationships: []
      }
      csat_items_s18_body_ok_bk: {
        Row: {
          backed_up_at: string | null
          body_ok: boolean | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          body_ok?: boolean | null
          id?: string | null
        }
        Update: {
          backed_up_at?: string | null
          body_ok?: boolean | null
          id?: string | null
        }
        Relationships: []
      }
      csat_items_s19_body_ok_bk: {
        Row: {
          backed_up_at: string | null
          body_ok: boolean | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          body_ok?: boolean | null
          id?: string | null
        }
        Update: {
          backed_up_at?: string | null
          body_ok?: boolean | null
          id?: string | null
        }
        Relationships: []
      }
      csat_items_stem_fix_20261023_bk: {
        Row: {
          backed_up_at: string | null
          id: string | null
          stem: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          id?: string | null
          stem?: string | null
        }
        Update: {
          backed_up_at?: string | null
          id?: string | null
          stem?: string | null
        }
        Relationships: []
      }
      csat_items_stem_fix_20261023b_bk: {
        Row: {
          backed_up_at: string | null
          id: string | null
          stem: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          id?: string | null
          stem?: string | null
        }
        Update: {
          backed_up_at?: string | null
          id?: string | null
          stem?: string | null
        }
        Relationships: []
      }
      csat_learner_state: {
        Row: {
          record: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          record: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          record?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      csat_listening_items: {
        Row: {
          answer: number | null
          choices: NonNullable<Json>
          exam_id: string
          extract_quality: string
          form: string | null
          item_id: string
          listening_type: string
          loaded_at: string
          needs_calc: boolean | null
          no: number
          notes: string | null
          points: number | null
          source: string
          speakers: number | null
          stem: string
          transcript: string
          transcript_words: number | null
          type_code: string | null
          visual: boolean
          visual_note: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: number | null
          choices: NonNullable<Json>
          exam_id: string
          extract_quality: string
          form?: string | null
          item_id: string
          listening_type: string
          loaded_at?: string
          needs_calc?: boolean | null
          no: number
          notes?: string | null
          points?: number | null
          source?: string
          speakers?: number | null
          stem: string
          transcript: string
          transcript_words?: number | null
          type_code?: string | null
          visual?: boolean
          visual_note?: string | null
        }
        Update: {
          answer?: number | null
          choices?: NonNullable<Json>
          exam_id?: string
          extract_quality?: string
          form?: string | null
          item_id?: string
          listening_type?: string
          loaded_at?: string
          needs_calc?: boolean | null
          no?: number
          notes?: string | null
          points?: number | null
          source?: string
          speakers?: number | null
          stem?: string
          transcript?: string
          transcript_words?: number | null
          type_code?: string | null
          visual?: boolean
          visual_note?: string | null
        }
        Relationships: []
      }
      csat_map_control: {
        Row: {
          active_release: string | null
          revision: number
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          active_release?: string | null
          revision?: number
          singleton?: boolean
        }
        Update: {
          active_release?: string | null
          revision?: number
          singleton?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_control_active_release_fkey"
            columns: ["active_release"]
            isOneToOne: false
            referencedRelation: "csat_map_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_drafts: {
        Row: {
          base_release: string | null
          created_at: string
          created_by: string
          document: NonNullable<Json>
          id: string
          note: string
          release_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          state: string
          title: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          base_release?: string | null
          created_at?: string
          created_by: string
          document: NonNullable<Json>
          id?: string
          note?: string
          release_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          state?: string
          title: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          base_release?: string | null
          created_at?: string
          created_by?: string
          document?: NonNullable<Json>
          id?: string
          note?: string
          release_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          state?: string
          title?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_drafts_base_release_fkey"
            columns: ["base_release"]
            isOneToOne: false
            referencedRelation: "csat_map_releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_map_drafts_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "csat_map_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_edge: {
        Row: {
          basis: string
          basis_claimed: string
          from_code: string
          id: number
          kind: string
          to_code: string
        }
        ComputedFields: never
        Insert: {
          basis?: string
          basis_claimed: string
          from_code: string
          id?: never
          kind: string
          to_code: string
        }
        Update: {
          basis?: string
          basis_claimed?: string
          from_code?: string
          id?: never
          kind?: string
          to_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_edge_from_code_fkey"
            columns: ["from_code"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "csat_map_edge_to_code_fkey"
            columns: ["to_code"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
        ]
      }
      csat_map_edge_source: {
        Row: {
          edge_id: number
          source_id: string
        }
        ComputedFields: never
        Insert: {
          edge_id: number
          source_id: string
        }
        Update: {
          edge_id?: number
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_edge_source_edge_id_fkey"
            columns: ["edge_id"]
            isOneToOne: false
            referencedRelation: "csat_map_edge"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_map_edge_source_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "csat_map_source"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          draft_id: string | null
          id: number
          note: string
          release_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          draft_id?: string | null
          id?: never
          note?: string
          release_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          draft_id?: string | null
          id?: never
          note?: string
          release_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_events_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "csat_map_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_map_events_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "csat_map_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_goal: {
        Row: {
          target_score: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          target_score: number
          updated_at?: string
          user_id: string
        }
        Update: {
          target_score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      csat_map_goal_final_assessment: {
        Row: {
          assessment_date: string
          client_key: string
          created_at: string
          goal_version_id: number
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_date: string
          client_key: string
          created_at?: string
          goal_version_id: number
          id?: never
          user_id: string
        }
        Update: {
          assessment_date?: string
          client_key?: string
          created_at?: string
          goal_version_id?: number
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_goal_final_assessment_goal_version_id_fkey"
            columns: ["goal_version_id"]
            isOneToOne: true
            referencedRelation: "csat_map_goal_version"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_goal_version: {
        Row: {
          client_key: string
          created_at: string
          id: number
          planning_budget: Json | null
          target_date: string | null
          target_exam: string | null
          target_grade: number | null
          target_score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_key: string
          created_at?: string
          id?: never
          planning_budget?: Json | null
          target_date?: string | null
          target_exam?: string | null
          target_grade?: number | null
          target_score: number
          user_id: string
        }
        Update: {
          client_key?: string
          created_at?: string
          id?: never
          planning_budget?: Json | null
          target_date?: string | null
          target_exam?: string | null
          target_grade?: number | null
          target_score?: number
          user_id?: string
        }
        Relationships: []
      }
      csat_map_item_rate: {
        Row: {
          error_rate: number
          exam_id: string
          metric: string
          no: number
          rank: number | null
          retrieved_at: string
          source_id: string
          unreported_choice_rate: number | null
        }
        ComputedFields: never
        Insert: {
          error_rate: number
          exam_id: string
          metric?: string
          no: number
          rank?: number | null
          retrieved_at: string
          source_id: string
          unreported_choice_rate?: number | null
        }
        Update: {
          error_rate?: number
          exam_id?: string
          metric?: string
          no?: number
          rank?: number | null
          retrieved_at?: string
          source_id?: string
          unreported_choice_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_item_rate_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_map_item_rate_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "csat_map_source"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_line_link: {
        Row: {
          line_code: string
          link_kind: string
          ref: string
        }
        ComputedFields: never
        Insert: {
          line_code: string
          link_kind: string
          ref: string
        }
        Update: {
          line_code?: string
          link_kind?: string
          ref?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_line_link_line_code_fkey"
            columns: ["line_code"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
        ]
      }
      csat_map_node: {
        Row: {
          axis: string | null
          code: string
          color_token: string | null
          evidence_status: string
          kind: string
          name: string
          signal: string | null
          sort: number
          summary: string | null
          track: string | null
          why: string | null
        }
        ComputedFields: never
        Insert: {
          axis?: string | null
          code: string
          color_token?: string | null
          evidence_status?: string
          kind: string
          name: string
          signal?: string | null
          sort?: number
          summary?: string | null
          track?: string | null
          why?: string | null
        }
        Update: {
          axis?: string | null
          code?: string
          color_token?: string | null
          evidence_status?: string
          kind?: string
          name?: string
          signal?: string | null
          sort?: number
          summary?: string | null
          track?: string | null
          why?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_node_axis_fkey"
            columns: ["axis"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "csat_map_node_track_fkey"
            columns: ["track"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
        ]
      }
      csat_map_node_source: {
        Row: {
          node_code: string
          source_id: string
        }
        ComputedFields: never
        Insert: {
          node_code: string
          source_id: string
        }
        Update: {
          node_code?: string
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_node_source_node_code_fkey"
            columns: ["node_code"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "csat_map_node_source_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "csat_map_source"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_map_releases: {
        Row: {
          created_at: string
          created_by: string
          document: NonNullable<Json>
          id: string
          note: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          document: NonNullable<Json>
          id?: string
          note: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          document?: NonNullable<Json>
          id?: string
          note?: string
          title?: string
        }
        Relationships: []
      }
      csat_map_settings: {
        Row: {
          active: boolean
          created_at: string
          id: number
          settings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: never
          settings: NonNullable<Json>
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: never
          settings?: NonNullable<Json>
        }
        Relationships: []
      }
      csat_map_source: {
        Row: {
          citation: string
          created_at: string
          id: string
          status: string
          supports: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          citation: string
          created_at?: string
          id: string
          status: string
          supports: string
          url?: string | null
        }
        Update: {
          citation?: string
          created_at?: string
          id?: string
          status?: string
          supports?: string
          url?: string | null
        }
        Relationships: []
      }
      csat_map_task: {
        Row: {
          cadence: string
          done_when: string
          how: string
          id: string
          line_code: string
          material: string
          method_line: string | null
          ord: number
          title: string
        }
        ComputedFields: never
        Insert: {
          cadence: string
          done_when: string
          how: string
          id: string
          line_code: string
          material: string
          method_line?: string | null
          ord: number
          title: string
        }
        Update: {
          cadence?: string
          done_when?: string
          how?: string
          id?: string
          line_code?: string
          material?: string
          method_line?: string | null
          ord?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_task_line_code_fkey"
            columns: ["line_code"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "csat_map_task_method_line_fkey"
            columns: ["method_line"]
            isOneToOne: false
            referencedRelation: "csat_map_node"
            referencedColumns: ["code"]
          },
        ]
      }
      csat_map_task_done: {
        Row: {
          done_at: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          done_at?: string
          task_id: string
          user_id: string
        }
        Update: {
          done_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_map_task_done_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "csat_map_task"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_pipeline_approvals: {
        Row: {
          decided_at: string
          decided_by: string
          decision: string
          evidence: NonNullable<Json>
          id: string
          reason: string | null
          stage: string
          subject_id: string
          subject_kind: string
        }
        ComputedFields: never
        Insert: {
          decided_at?: string
          decided_by: string
          decision: string
          evidence?: NonNullable<Json>
          id?: string
          reason?: string | null
          stage: string
          subject_id: string
          subject_kind: string
        }
        Update: {
          decided_at?: string
          decided_by?: string
          decision?: string
          evidence?: NonNullable<Json>
          id?: string
          reason?: string | null
          stage?: string
          subject_id?: string
          subject_kind?: string
        }
        Relationships: []
      }
      csat_review_batches: {
        Row: {
          agents: number | null
          batch: string
          chunk_size: number | null
          detail: NonNullable<Json>
          items: number
          kind: string
          note: string | null
          published: number | null
          re_rejected: number | null
          recorded_at: string
          refused: number | null
          run_date: string
          tokens: Json | null
        }
        ComputedFields: never
        Insert: {
          agents?: number | null
          batch: string
          chunk_size?: number | null
          detail?: NonNullable<Json>
          items: number
          kind: string
          note?: string | null
          published?: number | null
          re_rejected?: number | null
          recorded_at?: string
          refused?: number | null
          run_date: string
          tokens?: Json | null
        }
        Update: {
          agents?: number | null
          batch?: string
          chunk_size?: number | null
          detail?: NonNullable<Json>
          items?: number
          kind?: string
          note?: string | null
          published?: number | null
          re_rejected?: number | null
          recorded_at?: string
          refused?: number | null
          run_date?: string
          tokens?: Json | null
        }
        Relationships: []
      }
      csat_review_followups: {
        Row: {
          finding: string
          finding_key: string
          item_id: string
          noted_on: string
          severity: string
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          finding: string
          finding_key: string
          item_id: string
          noted_on: string
          severity: string
          source: string
          status?: string
          updated_at?: string
        }
        Update: {
          finding?: string
          finding_key?: string
          item_id?: string
          noted_on?: string
          severity?: string
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      csat_review_prechecks: {
        Row: {
          analysis_hash: string
          analysis_id: string
          checked_at: string
          commit: string | null
          errors: NonNullable<Json>
          input_hash: string
          item_id: string
          precheck_version: number
          units_hash: string
          units_version: number | null
          warnings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          analysis_hash: string
          analysis_id: string
          checked_at?: string
          commit?: string | null
          errors?: NonNullable<Json>
          input_hash?: string
          item_id: string
          precheck_version: number
          units_hash?: string
          units_version?: number | null
          warnings?: NonNullable<Json>
        }
        Update: {
          analysis_hash?: string
          analysis_id?: string
          checked_at?: string
          commit?: string | null
          errors?: NonNullable<Json>
          input_hash?: string
          item_id?: string
          precheck_version?: number
          units_hash?: string
          units_version?: number | null
          warnings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_prechecks_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_prechecks_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_prechecks_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_review_queue: {
        Row: {
          due_at: string
          item_id: string
          stage: number
          type_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          due_at: string
          item_id: string
          stage: number
          type_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          due_at?: string
          item_id?: string
          stage?: number
          type_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      csat_review_runs: {
        Row: {
          agent_run: string
          analysis_id: string | null
          created_at: string
          id: string
          item_id: string
          kind: string
          parent_run_id: string | null
          persona: string | null
          reveal_analysis_hash: string | null
          reveal_answer_hash: string | null
          reveal_input_hash: string | null
          reveal_units_hash: string | null
          revealed_at: string | null
          role: string
          solve_answer: number | null
          solve_answer_hash: string | null
          solve_answer_hash_backfilled: boolean
          solve_committed_at: string | null
          solve_input_hash: string | null
          solve_note: string | null
        }
        ComputedFields: never
        Insert: {
          agent_run: string
          analysis_id?: string | null
          created_at?: string
          id?: string
          item_id: string
          kind?: string
          parent_run_id?: string | null
          persona?: string | null
          reveal_analysis_hash?: string | null
          reveal_answer_hash?: string | null
          reveal_input_hash?: string | null
          reveal_units_hash?: string | null
          revealed_at?: string | null
          role: string
          solve_answer?: number | null
          solve_answer_hash?: string | null
          solve_answer_hash_backfilled?: boolean
          solve_committed_at?: string | null
          solve_input_hash?: string | null
          solve_note?: string | null
        }
        Update: {
          agent_run?: string
          analysis_id?: string | null
          created_at?: string
          id?: string
          item_id?: string
          kind?: string
          parent_run_id?: string | null
          persona?: string | null
          reveal_analysis_hash?: string | null
          reveal_answer_hash?: string | null
          reveal_input_hash?: string | null
          reveal_units_hash?: string | null
          revealed_at?: string | null
          role?: string
          solve_answer?: number | null
          solve_answer_hash?: string | null
          solve_answer_hash_backfilled?: boolean
          solve_committed_at?: string | null
          solve_input_hash?: string | null
          solve_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_runs_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_runs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_runs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_runs_parent_run_id_fkey"
            columns: ["parent_run_id"]
            isOneToOne: false
            referencedRelation: "csat_review_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_review_visual_analysis_bindings: {
        Row: {
          analysis_id: string
          analyst_run: string
          asset_id: string
          bound_at: string
          input_hash: string
          units_hash: string
        }
        ComputedFields: never
        Insert: {
          analysis_id: string
          analyst_run: string
          asset_id: string
          bound_at?: string
          input_hash: string
          units_hash: string
        }
        Update: {
          analysis_id?: string
          analyst_run?: string
          asset_id?: string
          bound_at?: string
          input_hash?: string
          units_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_visual_analysis_bindings_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: true
            referencedRelation: "csat_item_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_visual_analysis_bindings_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "csat_review_visual_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_review_visual_assets: {
        Row: {
          created_at: string
          id: string
          image_png: string
          image_sha256: string | null
          inspected_by: string
          inspection_note: string
          item_id: string
          pdf_page: number
          pdf_sha256: string
          source_input_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_png: string
          image_sha256?: never
          inspected_by: string
          inspection_note: string
          item_id: string
          pdf_page: number
          pdf_sha256: string
          source_input_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          image_png?: string
          image_sha256?: never
          inspected_by?: string
          inspection_note?: string
          item_id?: string
          pdf_page?: number
          pdf_sha256?: string
          source_input_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_visual_assets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_visual_assets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_review_visual_deliveries: {
        Row: {
          asset_id: string
          delivered_at: string
          input_hash: string
          run_id: string
          units_hash: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          delivered_at?: string
          input_hash: string
          run_id: string
          units_hash: string
        }
        Update: {
          asset_id?: string
          delivered_at?: string
          input_hash?: string
          run_id?: string
          units_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_visual_deliveries_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "csat_review_visual_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_visual_deliveries_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: true
            referencedRelation: "csat_review_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_review_visual_heads: {
        Row: {
          activated_at: string
          asset_id: string
          generation: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          asset_id: string
          generation?: string
          item_id: string
        }
        Update: {
          activated_at?: string
          asset_id?: string
          generation?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_visual_heads_item_id_asset_id_fkey"
            columns: ["item_id", "asset_id"]
            isOneToOne: false
            referencedRelation: "csat_review_visual_assets"
            referencedColumns: ["item_id", "id"]
          },
          {
            foreignKeyName: "csat_review_visual_heads_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_visual_heads_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_review_visual_receipts: {
        Row: {
          asset_id: string
          input_hash: string
          observation: string
          observed_at: string
          run_id: string
          units_hash: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          input_hash: string
          observation: string
          observed_at?: string
          run_id: string
          units_hash: string
        }
        Update: {
          asset_id?: string
          input_hash?: string
          observation?: string
          observed_at?: string
          run_id?: string
          units_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_review_visual_receipts_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "csat_review_visual_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_review_visual_receipts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: true
            referencedRelation: "csat_review_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_session_attempts: {
        Row: {
          answered_at: string
          confused: boolean
          correct: boolean | null
          id: string
          item_id: string
          sec: number
          type_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at: string
          confused?: boolean
          correct?: boolean | null
          id?: string
          item_id: string
          sec?: number
          type_id: string
          user_id: string
        }
        Update: {
          answered_at?: string
          confused?: boolean
          correct?: boolean | null
          id?: string
          item_id?: string
          sec?: number
          type_id?: string
          user_id?: string
        }
        Relationships: []
      }
      csat_skeleton_item_map: {
        Row: {
          agreement: string
          analysis_version: number | null
          aux_tasks: string[]
          codebook_rev: string
          created_at: string
          item_id: string
          judges: string[]
          level: number | null
          level_boundary: boolean | null
          level_source: string | null
          markers: Json | null
          primary_task: string | null
          section: string
          sentence_level: number | null
          source: string
          vocab_level: number | null
          wrong_rate: number | null
        }
        ComputedFields: never
        Insert: {
          agreement: string
          analysis_version?: number | null
          aux_tasks?: string[]
          codebook_rev: string
          created_at?: string
          item_id: string
          judges?: string[]
          level?: number | null
          level_boundary?: boolean | null
          level_source?: string | null
          markers?: Json | null
          primary_task?: string | null
          section?: string
          sentence_level?: number | null
          source: string
          vocab_level?: number | null
          wrong_rate?: number | null
        }
        Update: {
          agreement?: string
          analysis_version?: number | null
          aux_tasks?: string[]
          codebook_rev?: string
          created_at?: string
          item_id?: string
          judges?: string[]
          level?: number | null
          level_boundary?: boolean | null
          level_source?: string | null
          markers?: Json | null
          primary_task?: string | null
          section?: string
          sentence_level?: number | null
          source?: string
          vocab_level?: number | null
          wrong_rate?: number | null
        }
        Relationships: []
      }
      csat_skeleton_judgment: {
        Row: {
          aux_tasks: string[]
          codebook_rev: string
          confidence: string
          created_at: string
          id: number
          item_id: string
          judge: string
          judge_model: string
          level: number
          primary_task: string
          round: string
          source: string
        }
        ComputedFields: never
        Insert: {
          aux_tasks?: string[]
          codebook_rev: string
          confidence: string
          created_at?: string
          id?: never
          item_id: string
          judge: string
          judge_model: string
          level: number
          primary_task: string
          round: string
          source: string
        }
        Update: {
          aux_tasks?: string[]
          codebook_rev?: string
          confidence?: string
          created_at?: string
          id?: never
          item_id?: string
          judge?: string
          judge_model?: string
          level?: number
          primary_task?: string
          round?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_skeleton_judgment_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_skeleton_judgment_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_skeleton_marker: {
        Row: {
          comb: number
          created_at: string
          cue: number
          ev: number
          id: number
          item_id: string
          judge: string
          judge_model: string
          ref: number
          round: string
          rs: number
          scope: number
        }
        ComputedFields: never
        Insert: {
          comb: number
          created_at?: string
          cue: number
          ev: number
          id?: never
          item_id: string
          judge: string
          judge_model: string
          ref: number
          round: string
          rs: number
          scope: number
        }
        Update: {
          comb?: number
          created_at?: string
          cue?: number
          ev?: number
          id?: never
          item_id?: string
          judge?: string
          judge_model?: string
          ref?: number
          round?: string
          rs?: number
          scope?: number
        }
        Relationships: [
          {
            foreignKeyName: "csat_skeleton_marker_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_skeleton_marker_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_source_eligibility: {
        Row: {
          article_id: string
          excerpt_evidence: NonNullable<Json>
          input: NonNullable<Json>
          linked_items: number
          measured_at: string
          policy_version: number
          quality_flags: string[]
          result: NonNullable<Json>
          source: string
          source_input_hash: string | null
          source_updated_at: string
          uses: string[] | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          excerpt_evidence?: NonNullable<Json>
          input: NonNullable<Json>
          linked_items?: number
          measured_at?: string
          policy_version: number
          quality_flags?: string[]
          result: NonNullable<Json>
          source: string
          source_input_hash?: string | null
          source_updated_at: string
          uses?: string[] | null
        }
        Update: {
          article_id?: string
          excerpt_evidence?: NonNullable<Json>
          input?: NonNullable<Json>
          linked_items?: number
          measured_at?: string
          policy_version?: number
          quality_flags?: string[]
          result?: NonNullable<Json>
          source?: string
          source_input_hash?: string | null
          source_updated_at?: string
          uses?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "csat_source_eligibility_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "csat_source_eligibility_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_source_eligibility_history: {
        Row: {
          article_id: string
          id: number
          previous: NonNullable<Json>
          replaced_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          id?: never
          previous: NonNullable<Json>
          replaced_at?: string
        }
        Update: {
          article_id?: string
          id?: never
          previous?: NonNullable<Json>
          replaced_at?: string
        }
        Relationships: []
      }
      csat_source_registry: {
        Row: {
          active: boolean
          added_at: string
          added_by: string | null
          feed_ids: string[]
          harvest_cmd: string | null
          homepage: string | null
          label: string
          license_class: string | null
          note: string | null
          profile: Json | null
          role_note: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          added_at?: string
          added_by?: string | null
          feed_ids?: string[]
          harvest_cmd?: string | null
          homepage?: string | null
          label: string
          license_class?: string | null
          note?: string | null
          profile?: Json | null
          role_note?: string | null
          source: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          added_at?: string
          added_by?: string | null
          feed_ids?: string[]
          harvest_cmd?: string | null
          homepage?: string | null
          label?: string
          license_class?: string | null
          note?: string | null
          profile?: Json | null
          role_note?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      csat_source_snapshots: {
        Row: {
          duration_ms: number
          id: string
          payload: NonNullable<Json>
          rows_total: number
          taken_at: string
          taken_by: string
        }
        ComputedFields: never
        Insert: {
          duration_ms?: number
          id?: string
          payload: NonNullable<Json>
          rows_total: number
          taken_at?: string
          taken_by?: string
        }
        Update: {
          duration_ms?: number
          id?: string
          payload?: NonNullable<Json>
          rows_total?: number
          taken_at?: string
          taken_by?: string
        }
        Relationships: []
      }
      csat_source_targets: {
        Row: {
          active: boolean
          basis: Json | null
          created_at: string
          created_by: string | null
          key: string
          label: string
          match: NonNullable<Json>
          mode: string
          note: string | null
          scope: string
          sort_order: number
          target_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          basis?: Json | null
          created_at?: string
          created_by?: string | null
          key: string
          label: string
          match?: NonNullable<Json>
          mode: string
          note?: string | null
          scope: string
          sort_order?: number
          target_value: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          basis?: Json | null
          created_at?: string
          created_by?: string | null
          key?: string
          label?: string
          match?: NonNullable<Json>
          mode?: string
          note?: string | null
          scope?: string
          sort_order?: number
          target_value?: number
          updated_at?: string
        }
        Relationships: []
      }
      csat_stage_gates: {
        Row: {
          is_locked: boolean
          metric: string
          note: string | null
          stage: string
          threshold: number
        }
        ComputedFields: never
        Insert: {
          is_locked?: boolean
          metric: string
          note?: string | null
          stage: string
          threshold: number
        }
        Update: {
          is_locked?: boolean
          metric?: string
          note?: string | null
          stage?: string
          threshold?: number
        }
        Relationships: []
      }
      csat_trap_attempts: {
        Row: {
          answer_trap: string
          answered_at: string
          choice: number
          id: string
          is_correct: boolean | null
          item_id: string
          picked_trap: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_trap: string
          answered_at?: string
          choice: number
          id?: string
          is_correct?: never
          item_id: string
          picked_trap: string
          user_id: string
        }
        Update: {
          answer_trap?: string
          answered_at?: string
          choice?: number
          id?: string
          is_correct?: never
          item_id?: string
          picked_trap?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_trap_attempts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_trap_attempts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_type_reports: {
        Row: {
          answer_locus_pattern: string | null
          failure_modes: NonNullable<Json>
          grade: number
          n_analyzed: number
          open_questions: NonNullable<Json>
          organizer: string
          procedure_steps: NonNullable<Json>
          recurring_traps: NonNullable<Json>
          status: string
          time_budget_sec: number | null
          type_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_locus_pattern?: string | null
          failure_modes?: NonNullable<Json>
          grade?: number
          n_analyzed?: number
          open_questions?: NonNullable<Json>
          organizer?: string
          procedure_steps?: NonNullable<Json>
          recurring_traps?: NonNullable<Json>
          status?: string
          time_budget_sec?: number | null
          type_id: string
          updated_at?: string
        }
        Update: {
          answer_locus_pattern?: string | null
          failure_modes?: NonNullable<Json>
          grade?: number
          n_analyzed?: number
          open_questions?: NonNullable<Json>
          organizer?: string
          procedure_steps?: NonNullable<Json>
          recurring_traps?: NonNullable<Json>
          status?: string
          time_budget_sec?: number | null
          type_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_type_reports_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "csat_types"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_types: {
        Row: {
          created_at: string
          id: string
          in_scope: boolean
          match_pattern: string | null
          name: string
          section: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          in_scope?: boolean
          match_pattern?: string | null
          name: string
          section: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          in_scope?: boolean
          match_pattern?: string | null
          name?: string
          section?: string
          status?: string
        }
        Relationships: []
      }
      csat_vl_calibration: {
        Row: {
          created_at: string
          id: number
          metrics: NonNullable<Json>
          params: NonNullable<Json>
          profile_rev: string
          run: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          metrics: NonNullable<Json>
          params: NonNullable<Json>
          profile_rev: string
          run: string
          synthetic?: boolean
        }
        Update: {
          created_at?: string
          id?: never
          metrics?: NonNullable<Json>
          params?: NonNullable<Json>
          profile_rev?: string
          run?: string
          synthetic?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "csat_vl_calibration_profile_rev_fkey"
            columns: ["profile_rev"]
            isOneToOne: false
            referencedRelation: "csat_vl_profile"
            referencedColumns: ["rev"]
          },
        ]
      }
      csat_vl_learner: {
        Row: {
          created_at: string
          grade: number
          id: number
          profile_rev: string
          run: string
          seed: string
          synthetic: boolean
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade: number
          id?: never
          profile_rev: string
          run: string
          seed: string
          synthetic?: boolean
          type: string
        }
        Update: {
          created_at?: string
          grade?: number
          id?: never
          profile_rev?: string
          run?: string
          seed?: string
          synthetic?: boolean
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "csat_vl_learner_profile_rev_fkey"
            columns: ["profile_rev"]
            isOneToOne: false
            referencedRelation: "csat_vl_profile"
            referencedColumns: ["rev"]
          },
        ]
      }
      csat_vl_profile: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          rev: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          rev: string
          synthetic?: boolean
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          rev?: string
          synthetic?: boolean
        }
        Relationships: []
      }
      csat_vl_response: {
        Row: {
          choice: number
          confidence: number | null
          created_at: string
          guessed: boolean
          id: number
          item_id: string
          learner_id: number
          solver: string | null
          source: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          choice: number
          confidence?: number | null
          created_at?: string
          guessed?: boolean
          id?: never
          item_id: string
          learner_id: number
          solver?: string | null
          source: string
          synthetic?: boolean
        }
        Update: {
          choice?: number
          confidence?: number | null
          created_at?: string
          guessed?: boolean
          id?: never
          item_id?: string
          learner_id?: number
          solver?: string | null
          source?: string
          synthetic?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "csat_vl_response_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "csat_vl_learner"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_vl_sheet: {
        Row: {
          choices: string
          created_at: string
          exam_id: string
          grade: number
          id: number
          item_from: number
          params_rev: string
          run: string
          score: number | null
          seed: string
          solver: string | null
          source: string
          synthetic: boolean
          theta: number | null
          type: string
        }
        ComputedFields: never
        Insert: {
          choices: string
          created_at?: string
          exam_id: string
          grade: number
          id?: never
          item_from: number
          params_rev: string
          run: string
          score?: number | null
          seed: string
          solver?: string | null
          source: string
          synthetic?: boolean
          theta?: number | null
          type: string
        }
        Update: {
          choices?: string
          created_at?: string
          exam_id?: string
          grade?: number
          id?: never
          item_from?: number
          params_rev?: string
          run?: string
          score?: number | null
          seed?: string
          solver?: string | null
          source?: string
          synthetic?: boolean
          theta?: number | null
          type?: string
        }
        Relationships: []
      }
      curriculum_rungs: {
        Row: {
          can_do: NonNullable<Json>
          created_at: string
          draft_note: string | null
          graduation: NonNullable<Json>
          is_draft: boolean
          level: number
          name_ko: string
          readiness_thresholds: NonNullable<Json>
          reading_steps: NonNullable<Json>
          sources: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_do?: NonNullable<Json>
          created_at?: string
          draft_note?: string | null
          graduation?: NonNullable<Json>
          is_draft?: boolean
          level: number
          name_ko: string
          readiness_thresholds?: NonNullable<Json>
          reading_steps?: NonNullable<Json>
          sources?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          can_do?: NonNullable<Json>
          created_at?: string
          draft_note?: string | null
          graduation?: NonNullable<Json>
          is_draft?: boolean
          level?: number
          name_ko?: string
          readiness_thresholds?: NonNullable<Json>
          reading_steps?: NonNullable<Json>
          sources?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_rungs_level_fkey"
            columns: ["level"]
            isOneToOne: true
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
        ]
      }
      daily_activity: {
        Row: {
          avg_accuracy: number | null
          by_module: Json | null
          date: string
          total_minutes: number | null
          total_reviews: number | null
          total_seconds: number
          total_words: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_accuracy?: number | null
          by_module?: Json | null
          date: string
          total_minutes?: number | null
          total_reviews?: number | null
          total_seconds?: number
          total_words?: number | null
          user_id: string
        }
        Update: {
          avg_accuracy?: number | null
          by_module?: Json | null
          date?: string
          total_minutes?: number | null
          total_reviews?: number | null
          total_seconds?: number
          total_words?: number | null
          user_id?: string
        }
        Relationships: []
      }
      db_health_action_log: {
        Row: {
          action: string
          actor: string | null
          error: string | null
          finding_id: number | null
          finished_at: string | null
          id: number
          ok: boolean | null
          reason: string | null
          result: string | null
          started_at: string
          target: string | null
          tier: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          error?: string | null
          finding_id?: number | null
          finished_at?: string | null
          id?: never
          ok?: boolean | null
          reason?: string | null
          result?: string | null
          started_at?: string
          target?: string | null
          tier: string
        }
        Update: {
          action?: string
          actor?: string | null
          error?: string | null
          finding_id?: number | null
          finished_at?: string | null
          id?: never
          ok?: boolean | null
          reason?: string | null
          result?: string | null
          started_at?: string
          target?: string | null
          tier?: string
        }
        Relationships: []
      }
      db_health_checkpoints: {
        Row: {
          created_at: string
          id: number
          label: string
          measured_at: string
          note: string | null
          phase: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          label: string
          measured_at: string
          note?: string | null
          phase: string
        }
        Update: {
          created_at?: string
          id?: never
          label?: string
          measured_at?: string
          note?: string | null
          phase?: string
        }
        Relationships: []
      }
      db_health_exceptions: {
        Row: {
          created_at: string
          evidence: string
          expires_at: string | null
          fingerprint: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence: string
          expires_at?: string | null
          fingerprint: string
          reason: string
        }
        Update: {
          created_at?: string
          evidence?: string
          expires_at?: string | null
          fingerprint?: string
          reason?: string
        }
        Relationships: []
      }
      db_health_findings: {
        Row: {
          axis: string
          detail: string
          evidence: NonNullable<Json>
          fingerprint: string
          first_seen_at: string
          id: number
          last_seen_at: string
          note: string | null
          occurrences: number
          resolved_at: string | null
          severity: string
          status: string
          suggested_sql: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          axis: string
          detail: string
          evidence?: NonNullable<Json>
          fingerprint: string
          first_seen_at?: string
          id?: never
          last_seen_at?: string
          note?: string | null
          occurrences?: number
          resolved_at?: string | null
          severity: string
          status?: string
          suggested_sql?: string | null
          title: string
        }
        Update: {
          axis?: string
          detail?: string
          evidence?: NonNullable<Json>
          fingerprint?: string
          first_seen_at?: string
          id?: never
          last_seen_at?: string
          note?: string | null
          occurrences?: number
          resolved_at?: string | null
          severity?: string
          status?: string
          suggested_sql?: string | null
          title?: string
        }
        Relationships: []
      }
      db_health_metrics: {
        Row: {
          axis: string
          dims: NonNullable<Json>
          id: number
          measured_at: string
          metric: string
          value: number
        }
        ComputedFields: never
        Insert: {
          axis: string
          dims?: NonNullable<Json>
          id?: never
          measured_at?: string
          metric: string
          value: number
        }
        Update: {
          axis?: string
          dims?: NonNullable<Json>
          id?: never
          measured_at?: string
          metric?: string
          value?: number
        }
        Relationships: []
      }
      dialect_map: {
        Row: {
          note: string | null
          standard: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          note?: string | null
          standard: string
          variant: string
        }
        Update: {
          note?: string | null
          standard?: string
          variant?: string
        }
        Relationships: []
      }
      dict_authored_antonyms_backup: {
        Row: {
          applied_at: string
          new_antonyms: string[]
          old_antonyms: string[] | null
          old_provenance: Json | null
          run_id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          new_antonyms: string[]
          old_antonyms?: string[] | null
          old_provenance?: Json | null
          run_id: string
          word: string
        }
        Update: {
          applied_at?: string
          new_antonyms?: string[]
          old_antonyms?: string[] | null
          old_provenance?: Json | null
          run_id?: string
          word?: string
        }
        Relationships: []
      }
      dictation_attempts: {
        Row: {
          accuracy: number
          created_at: string
          duration_ms: number | null
          error_tags: string[]
          expected: string
          hints_used: number
          id: string
          item_idx: number
          replay_count: number
          session_id: string
          skipped: boolean
          target_hits: string[]
          target_words: string[]
          user_id: string
          user_input: string
          word_results: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          accuracy?: number
          created_at?: string
          duration_ms?: number | null
          error_tags?: string[]
          expected: string
          hints_used?: number
          id?: string
          item_idx: number
          replay_count?: number
          session_id: string
          skipped?: boolean
          target_hits?: string[]
          target_words?: string[]
          user_id: string
          user_input?: string
          word_results?: NonNullable<Json>
        }
        Update: {
          accuracy?: number
          created_at?: string
          duration_ms?: number | null
          error_tags?: string[]
          expected?: string
          hints_used?: number
          id?: string
          item_idx?: number
          replay_count?: number
          session_id?: string
          skipped?: boolean
          target_hits?: string[]
          target_words?: string[]
          user_id?: string
          user_input?: string
          word_results?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "dictation_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "dictation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      dictation_sessions: {
        Row: {
          avg_accuracy: number | null
          chapter_idx: number | null
          completed_at: string | null
          completed_items: number
          config: NonNullable<Json>
          duration_ms: number | null
          id: string
          items: Json | null
          library_book_id: string | null
          longest_perfect_words: number | null
          shared_set_id: string | null
          source_kind: string
          started_at: string
          text_id: string | null
          title: string
          total_hints: number
          total_items: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_accuracy?: number | null
          chapter_idx?: number | null
          completed_at?: string | null
          completed_items?: number
          config?: NonNullable<Json>
          duration_ms?: number | null
          id?: string
          items?: Json | null
          library_book_id?: string | null
          longest_perfect_words?: number | null
          shared_set_id?: string | null
          source_kind: string
          started_at?: string
          text_id?: string | null
          title: string
          total_hints?: number
          total_items?: number
          user_id: string
        }
        Update: {
          avg_accuracy?: number | null
          chapter_idx?: number | null
          completed_at?: string | null
          completed_items?: number
          config?: NonNullable<Json>
          duration_ms?: number | null
          id?: string
          items?: Json | null
          library_book_id?: string | null
          longest_perfect_words?: number | null
          shared_set_id?: string | null
          source_kind?: string
          started_at?: string
          text_id?: string | null
          title?: string
          total_hints?: number
          total_items?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dictation_sessions_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dictation_sessions_shared_set_id_fkey"
            columns: ["shared_set_id"]
            isOneToOne: false
            referencedRelation: "shared_word_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dictation_sessions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dictation_sessions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      dictionary_categories: {
        Row: {
          cover_emoji: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          level: number
          name_en: string
          name_ko: string | null
          parent_id: string | null
          sort_order: number | null
          updated_at: string | null
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          cover_emoji?: string | null
          created_at?: string | null
          id: string
          is_active?: boolean | null
          level: number
          name_en: string
          name_ko?: string | null
          parent_id?: string | null
          sort_order?: number | null
          updated_at?: string | null
          word_count?: number | null
        }
        Update: {
          cover_emoji?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          level?: number
          name_en?: string
          name_ko?: string | null
          parent_id?: string | null
          sort_order?: number | null
          updated_at?: string | null
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "dictionary_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "dictionary_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      dictionary_word_categories: {
        Row: {
          added_at: string | null
          category_id: string
          cefr_in_context: string | null
          pos_in_context: string | null
          rank_in_category: number | null
          source: string
          word: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          category_id: string
          cefr_in_context?: string | null
          pos_in_context?: string | null
          rank_in_category?: number | null
          source?: string
          word: string
        }
        Update: {
          added_at?: string | null
          category_id?: string
          cefr_in_context?: string | null
          pos_in_context?: string | null
          rank_in_category?: number | null
          source?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "dictionary_word_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "dictionary_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dictionary_word_categories_word_fkey"
            columns: ["word"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
      echo_match_attempts: {
        Row: {
          attempt_number: number
          created_at: string | null
          duration_ms: number | null
          energy_score: number | null
          id: string
          overall_score: number | null
          pitch_score: number | null
          sentence_id: string
          session_id: string
          timing_score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number
          created_at?: string | null
          duration_ms?: number | null
          energy_score?: number | null
          id?: string
          overall_score?: number | null
          pitch_score?: number | null
          sentence_id: string
          session_id: string
          timing_score?: number | null
          user_id: string
        }
        Update: {
          attempt_number?: number
          created_at?: string | null
          duration_ms?: number | null
          energy_score?: number | null
          id?: string
          overall_score?: number | null
          pitch_score?: number | null
          sentence_id?: string
          session_id?: string
          timing_score?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "echo_match_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "echo_match_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      echo_match_sessions: {
        Row: {
          avg_energy_score: number | null
          avg_overall_score: number | null
          avg_pitch_score: number | null
          avg_timing_score: number | null
          best_sentence_score: number | null
          completed_sentences: number | null
          ended_at: string | null
          id: string
          library_book_id: string | null
          retried_sentence_ids: string[] | null
          started_at: string | null
          text_id: string
          total_sentences: number | null
          user_id: string
          worst_sentence_score: number | null
        }
        ComputedFields: never
        Insert: {
          avg_energy_score?: number | null
          avg_overall_score?: number | null
          avg_pitch_score?: number | null
          avg_timing_score?: number | null
          best_sentence_score?: number | null
          completed_sentences?: number | null
          ended_at?: string | null
          id?: string
          library_book_id?: string | null
          retried_sentence_ids?: string[] | null
          started_at?: string | null
          text_id: string
          total_sentences?: number | null
          user_id: string
          worst_sentence_score?: number | null
        }
        Update: {
          avg_energy_score?: number | null
          avg_overall_score?: number | null
          avg_pitch_score?: number | null
          avg_timing_score?: number | null
          best_sentence_score?: number | null
          completed_sentences?: number | null
          ended_at?: string | null
          id?: string
          library_book_id?: string | null
          retried_sentence_ids?: string[] | null
          started_at?: string | null
          text_id?: string
          total_sentences?: number | null
          user_id?: string
          worst_sentence_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "echo_match_sessions_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "echo_match_sessions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "echo_match_sessions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      english_irregular_forms: {
        Row: {
          base: string
          form: string
          note: string | null
          pos: string | null
        }
        ComputedFields: never
        Insert: {
          base: string
          form: string
          note?: string | null
          pos?: string | null
        }
        Update: {
          base?: string
          form?: string
          note?: string | null
          pos?: string | null
        }
        Relationships: []
      }
      extraction_judgments: {
        Row: {
          chapter_idx: number | null
          composite_at: number
          headword: string
          id: string
          in_cap: boolean
          judge_kind: string
          judged_at: string
          judged_by: string | null
          mode: string
          pair_wins: boolean | null
          pair_word: string | null
          sort_order_at: number
          source_id: string
          source_kind: string
          v_level_at: number | null
          verdict: string
          word: string
        }
        ComputedFields: never
        Insert: {
          chapter_idx?: number | null
          composite_at: number
          headword: string
          id?: string
          in_cap: boolean
          judge_kind?: string
          judged_at?: string
          judged_by?: string | null
          mode?: string
          pair_wins?: boolean | null
          pair_word?: string | null
          sort_order_at: number
          source_id: string
          source_kind: string
          v_level_at?: number | null
          verdict: string
          word: string
        }
        Update: {
          chapter_idx?: number | null
          composite_at?: number
          headword?: string
          id?: string
          in_cap?: boolean
          judge_kind?: string
          judged_at?: string
          judged_by?: string | null
          mode?: string
          pair_wins?: boolean | null
          pair_word?: string | null
          sort_order_at?: number
          source_id?: string
          source_kind?: string
          v_level_at?: number | null
          verdict?: string
          word?: string
        }
        Relationships: []
      }
      factory_dcp_admission: {
        Row: {
          admitted_by: string
          artifact_revision: string
          body: NonNullable<Json>
          body_hash: string
          created_at: string
          dcp_item_id: string
          id: string
          order_hash: string
          order_revision: number
          product_order_id: string
          request_key: string
          review_kind: string
          review_model: string
          review_sha256: string
          role: string
          source_content_sha256: string
          source_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          admitted_by: string
          artifact_revision: string
          body: NonNullable<Json>
          body_hash: string
          created_at?: string
          dcp_item_id: string
          id?: string
          order_hash: string
          order_revision: number
          product_order_id: string
          request_key: string
          review_kind: string
          review_model: string
          review_sha256: string
          role: string
          source_content_sha256: string
          source_id: string
          task_id: string
        }
        Update: {
          admitted_by?: string
          artifact_revision?: string
          body?: NonNullable<Json>
          body_hash?: string
          created_at?: string
          dcp_item_id?: string
          id?: string
          order_hash?: string
          order_revision?: number
          product_order_id?: string
          request_key?: string
          review_kind?: string
          review_model?: string
          review_sha256?: string
          role?: string
          source_content_sha256?: string
          source_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_dcp_admission_dcp_item_id_fkey"
            columns: ["dcp_item_id"]
            isOneToOne: true
            referencedRelation: "csat_dcp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factory_dcp_admission_product_order_id_order_revision_orde_fkey"
            columns: ["product_order_id", "order_revision", "order_hash"]
            isOneToOne: false
            referencedRelation: "factory_product_order"
            referencedColumns: [
              "product_order_id",
              "order_revision",
              "order_hash",
            ]
          },
        ]
      }
      factory_dcp_attempt: {
        Row: {
          answer: NonNullable<Json>
          answer_hash: string
          artifact_revision: string
          csat_attempt_id: string
          dcp_item_id: string
          delivery_id: string
          evidence: boolean
          grader: string
          id: string
          is_correct: boolean
          mutation_id: string
          non_evidence_reason: string
          received_at: string
          result: NonNullable<Json>
          role: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          answer: NonNullable<Json>
          answer_hash: string
          artifact_revision: string
          csat_attempt_id: string
          dcp_item_id: string
          delivery_id: string
          evidence?: boolean
          grader: string
          id?: string
          is_correct: boolean
          mutation_id: string
          non_evidence_reason?: string
          received_at?: string
          result: NonNullable<Json>
          role: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          answer?: NonNullable<Json>
          answer_hash?: string
          artifact_revision?: string
          csat_attempt_id?: string
          dcp_item_id?: string
          delivery_id?: string
          evidence?: boolean
          grader?: string
          id?: string
          is_correct?: boolean
          mutation_id?: string
          non_evidence_reason?: string
          received_at?: string
          result?: NonNullable<Json>
          role?: string
          task_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_dcp_attempt_csat_attempt_id_fkey"
            columns: ["csat_attempt_id"]
            isOneToOne: false
            referencedRelation: "csat_item_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factory_dcp_attempt_dcp_item_id_fkey"
            columns: ["dcp_item_id"]
            isOneToOne: false
            referencedRelation: "factory_dcp_admission"
            referencedColumns: ["dcp_item_id"]
          },
          {
            foreignKeyName: "factory_dcp_attempt_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_delivery"
            referencedColumns: ["id"]
          },
        ]
      }
      factory_dcp_qualification: {
        Row: {
          args_hash: string
          artifact_revision: string
          created_at: string
          dcp_item_id: string
          qualification_id: string
          recorded_by: string
        }
        ComputedFields: never
        Insert: {
          args_hash: string
          artifact_revision: string
          created_at?: string
          dcp_item_id: string
          qualification_id: string
          recorded_by: string
        }
        Update: {
          args_hash?: string
          artifact_revision?: string
          created_at?: string
          dcp_item_id?: string
          qualification_id?: string
          recorded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_dcp_qualification_dcp_item_id_fkey"
            columns: ["dcp_item_id"]
            isOneToOne: true
            referencedRelation: "factory_dcp_admission"
            referencedColumns: ["dcp_item_id"]
          },
          {
            foreignKeyName: "factory_dcp_qualification_qualification_id_fkey"
            columns: ["qualification_id"]
            isOneToOne: true
            referencedRelation: "content_qualification"
            referencedColumns: ["id"]
          },
        ]
      }
      factory_lineage_request: {
        Row: {
          action: string
          actor: string
          body: NonNullable<Json>
          created_at: string
          request_key: string
          result: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          body: NonNullable<Json>
          created_at?: string
          request_key: string
          result: string
        }
        Update: {
          action?: string
          actor?: string
          body?: NonNullable<Json>
          created_at?: string
          request_key?: string
          result?: string
        }
        Relationships: []
      }
      factory_order: {
        Row: {
          created_at: string
          event_seq: number
          id: string
          line_id: string
          order_seq: number
          parent_order_id: string | null
          production_run_id: string | null
          quantity: number
          reason: string
          request_key: string
          role: string
          state: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_seq?: number
          id?: string
          line_id: string
          order_seq: number
          parent_order_id?: string | null
          production_run_id?: string | null
          quantity: number
          reason: string
          request_key: string
          role: string
          state?: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          event_seq?: number
          id?: string
          line_id?: string
          order_seq?: number
          parent_order_id?: string | null
          production_run_id?: string | null
          quantity?: number
          reason?: string
          request_key?: string
          role?: string
          state?: string
          task_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_order_line_id_user_id_workspace_id_role_task_id_fkey"
            columns: ["line_id", "user_id", "workspace_id", "role", "task_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_demand_line"
            referencedColumns: [
              "id",
              "user_id",
              "workspace_id",
              "role",
              "task_id",
            ]
          },
          {
            foreignKeyName: "factory_order_parent_order_id_fkey"
            columns: ["parent_order_id"]
            isOneToOne: false
            referencedRelation: "factory_order"
            referencedColumns: ["id"]
          },
        ]
      }
      factory_order_event: {
        Row: {
          actor: string | null
          created_at: string
          from_state: string | null
          id: number
          order_id: string
          production_run_id: string | null
          qualification_id: string | null
          reason: string | null
          request_key: string
          seq: number
          to_state: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          from_state?: string | null
          id?: number
          order_id: string
          production_run_id?: string | null
          qualification_id?: string | null
          reason?: string | null
          request_key: string
          seq: number
          to_state: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          from_state?: string | null
          id?: number
          order_id?: string
          production_run_id?: string | null
          qualification_id?: string | null
          reason?: string | null
          request_key?: string
          seq?: number
          to_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_order_event_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "factory_order"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factory_order_event_qualification_id_fkey"
            columns: ["qualification_id"]
            isOneToOne: false
            referencedRelation: "content_qualification"
            referencedColumns: ["id"]
          },
        ]
      }
      factory_order_product_link: {
        Row: {
          created_at: string
          demand_signature: string
          id: string
          linked_by: string
          order_hash: string
          order_id: string
          order_revision: number
          product_order_id: string
          quantity: number
          reason: string
          request_key: string
          snapshot: NonNullable<Json>
          snapshot_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          demand_signature: string
          id?: string
          linked_by: string
          order_hash: string
          order_id: string
          order_revision: number
          product_order_id: string
          quantity: number
          reason: string
          request_key: string
          snapshot: NonNullable<Json>
          snapshot_hash: string
        }
        Update: {
          created_at?: string
          demand_signature?: string
          id?: string
          linked_by?: string
          order_hash?: string
          order_id?: string
          order_revision?: number
          product_order_id?: string
          quantity?: number
          reason?: string
          request_key?: string
          snapshot?: NonNullable<Json>
          snapshot_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_order_product_link_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "factory_order"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factory_order_product_link_product_order_id_order_revision_fkey"
            columns: ["product_order_id", "order_revision", "order_hash"]
            isOneToOne: false
            referencedRelation: "factory_product_order"
            referencedColumns: [
              "product_order_id",
              "order_revision",
              "order_hash",
            ]
          },
        ]
      }
      factory_product_order: {
        Row: {
          canonical_order: string
          created_at: string
          order_hash: string
          order_revision: number
          product_order_id: string
          quantity: number
          reason: string
          registered_by: string
          request_key: string
          spec: NonNullable<Json>
          spec_hash: string
          unit: string
          validator: string
        }
        ComputedFields: never
        Insert: {
          canonical_order: string
          created_at?: string
          order_hash: string
          order_revision: number
          product_order_id: string
          quantity: number
          reason: string
          registered_by: string
          request_key: string
          spec: NonNullable<Json>
          spec_hash: string
          unit?: string
          validator?: string
        }
        Update: {
          canonical_order?: string
          created_at?: string
          order_hash?: string
          order_revision?: number
          product_order_id?: string
          quantity?: number
          reason?: string
          registered_by?: string
          request_key?: string
          spec?: NonNullable<Json>
          spec_hash?: string
          unit?: string
          validator?: string
        }
        Relationships: []
      }
      factory_product_order_withdrawal: {
        Row: {
          created_at: string
          id: string
          order_hash: string
          order_revision: number
          product_order_id: string
          reason: string
          request_key: string
          withdrawn_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_hash: string
          order_revision: number
          product_order_id: string
          reason: string
          request_key: string
          withdrawn_by: string
        }
        Update: {
          created_at?: string
          id?: string
          order_hash?: string
          order_revision?: number
          product_order_id?: string
          reason?: string
          request_key?: string
          withdrawn_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "factory_product_order_withdra_product_order_id_order_revis_fkey"
            columns: ["product_order_id", "order_revision", "order_hash"]
            isOneToOne: false
            referencedRelation: "factory_product_order"
            referencedColumns: [
              "product_order_id",
              "order_revision",
              "order_hash",
            ]
          },
        ]
      }
      fit_trial_chains: {
        Row: {
          created_at: string
          expires_at: string
          frozen_reason: string | null
          head_hash: string | null
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          frozen_reason?: string | null
          head_hash?: string | null
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          frozen_reason?: string | null
          head_hash?: string | null
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      fit_trial_claims: {
        Row: {
          anon_token_hash: string
          chain_id: string
          consent_scope: string
          consent_version: string
          consented_at: string
          id: string
          linked_count: number
          pending_hash: string
          record_id: string | null
          user_id: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          anon_token_hash: string
          chain_id: string
          consent_scope: string
          consent_version: string
          consented_at?: string
          id?: string
          linked_count: number
          pending_hash: string
          record_id?: string | null
          user_id: string
          withdrawn_at?: string | null
        }
        Update: {
          anon_token_hash?: string
          chain_id?: string
          consent_scope?: string
          consent_version?: string
          consented_at?: string
          id?: string
          linked_count?: number
          pending_hash?: string
          record_id?: string | null
          user_id?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fit_trial_claims_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: true
            referencedRelation: "fit_trial_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fit_trial_claims_pending_hash_fkey"
            columns: ["pending_hash"]
            isOneToOne: true
            referencedRelation: "fit_trial_pending"
            referencedColumns: ["handle_hash"]
          },
          {
            foreignKeyName: "fit_trial_claims_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "fit_trial_records"
            referencedColumns: ["id"]
          },
        ]
      }
      fit_trial_pending: {
        Row: {
          chain_id: string
          claim_id: string | null
          consumed_at: string | null
          created_at: string
          declined_at: string | null
          expires_at: string
          from_head: string
          handle_hash: string
          replaced_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chain_id: string
          claim_id?: string | null
          consumed_at?: string | null
          created_at?: string
          declined_at?: string | null
          expires_at?: string
          from_head: string
          handle_hash: string
          replaced_at?: string | null
          user_id: string
        }
        Update: {
          chain_id?: string
          claim_id?: string | null
          consumed_at?: string | null
          created_at?: string
          declined_at?: string | null
          expires_at?: string
          from_head?: string
          handle_hash?: string
          replaced_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fit_trial_pending_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "fit_trial_chains"
            referencedColumns: ["id"]
          },
        ]
      }
      fit_trial_records: {
        Row: {
          assistance: string
          chain_id: string
          choice: number
          correct: boolean
          first_at: string
          goal_selected: boolean | null
          id: string
          item_id: string
          last_at: string
          response_count: number
          source_hash: string
          user_id: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          assistance?: string
          chain_id: string
          choice: number
          correct: boolean
          first_at?: string
          goal_selected?: boolean | null
          id?: string
          item_id: string
          last_at?: string
          response_count?: number
          source_hash: string
          user_id?: string | null
          version?: number
        }
        Update: {
          assistance?: string
          chain_id?: string
          choice?: number
          correct?: boolean
          first_at?: string
          goal_selected?: boolean | null
          id?: string
          item_id?: string
          last_at?: string
          response_count?: number
          source_hash?: string
          user_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fit_trial_records_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: true
            referencedRelation: "fit_trial_chains"
            referencedColumns: ["id"]
          },
        ]
      }
      fit_trial_tokens: {
        Row: {
          chain_id: string
          issued_at: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          chain_id: string
          issued_at?: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          chain_id?: string
          issued_at?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fit_trial_tokens_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "fit_trial_chains"
            referencedColumns: ["id"]
          },
        ]
      }
      frequency_data_sources: {
        Row: {
          citation: string
          created_at: string | null
          id: number
          license: string
          source_key: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          citation: string
          created_at?: string | null
          id?: number
          license: string
          source_key: string
          url?: string | null
        }
        Update: {
          citation?: string
          created_at?: string | null
          id?: number
          license?: string
          source_key?: string
          url?: string | null
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          client_event_id: string | null
          event: string
          id: number
          meta: NonNullable<Json>
          occurred_at: string
          surface: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_event_id?: string | null
          event: string
          id?: never
          meta?: NonNullable<Json>
          occurred_at?: string
          surface?: string | null
          user_id?: string | null
        }
        Update: {
          client_event_id?: string | null
          event?: string
          id?: never
          meta?: NonNullable<Json>
          occurred_at?: string
          surface?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      guardian_links: {
        Row: {
          child_user_id: string
          confirmed_at: string | null
          created_at: string
          guardian_user_id: string
          id: string
          relation: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          child_user_id: string
          confirmed_at?: string | null
          created_at?: string
          guardian_user_id: string
          id?: string
          relation: string
          status?: string
          updated_at?: string
        }
        Update: {
          child_user_id?: string
          confirmed_at?: string | null
          created_at?: string
          guardian_user_id?: string
          id?: string
          relation?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      knowledge_applications: {
        Row: {
          audience: NonNullable<Json>
          created_at: string
          created_by: string
          exclusions: NonNullable<Json>
          id: string
          item_id: string
          release_approved_at: string | null
          release_approved_by: string | null
          release_note: string | null
          released_at: string | null
          status: string
          status_reason: string | null
          surface: string
          surface_ref: string
          updated_at: string
          updated_by: string
          version: number
        }
        ComputedFields: never
        Insert: {
          audience?: NonNullable<Json>
          created_at?: string
          created_by: string
          exclusions?: NonNullable<Json>
          id?: string
          item_id: string
          release_approved_at?: string | null
          release_approved_by?: string | null
          release_note?: string | null
          released_at?: string | null
          status?: string
          status_reason?: string | null
          surface: string
          surface_ref: string
          updated_at?: string
          updated_by: string
          version?: number
        }
        Update: {
          audience?: NonNullable<Json>
          created_at?: string
          created_by?: string
          exclusions?: NonNullable<Json>
          id?: string
          item_id?: string
          release_approved_at?: string | null
          release_approved_by?: string | null
          release_note?: string | null
          released_at?: string | null
          status?: string
          status_reason?: string | null
          surface?: string
          surface_ref?: string
          updated_at?: string
          updated_by?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_applications_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_csat_origin_host: {
        Row: {
          classified_at: string
          evidence_index: number
          evidence_kind: string | null
          host: string
          host_class: string
          passage_sha256: string
          rule: string
          run_id: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          classified_at?: string
          evidence_index: number
          evidence_kind?: string | null
          host: string
          host_class: string
          passage_sha256: string
          rule: string
          run_id?: string | null
          url: string
        }
        Update: {
          classified_at?: string
          evidence_index?: number
          evidence_kind?: string | null
          host?: string
          host_class?: string
          passage_sha256?: string
          rule?: string
          run_id?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_csat_origin_host_passage_sha256_fkey"
            columns: ["passage_sha256"]
            isOneToOne: false
            referencedRelation: "knowledge_csat_origins"
            referencedColumns: ["passage_sha256"]
          },
        ]
      }
      knowledge_csat_origins: {
        Row: {
          audience_level: string | null
          audit_ref: string
          audited_at: string
          evidence: NonNullable<Json>
          exam_id: string
          field: string | null
          grade: string | null
          item_ids: string[]
          kind_judged_at: string | null
          kind_run_id: string | null
          note: string | null
          oa_status: string | null
          passage_sha256: string
          representative_item_id: string
          source_authors: string[]
          source_kind: string | null
          source_part: string | null
          source_publisher: string | null
          source_title: string | null
          source_year: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          audience_level?: string | null
          audit_ref: string
          audited_at: string
          evidence?: NonNullable<Json>
          exam_id: string
          field?: string | null
          grade?: never
          item_ids: string[]
          kind_judged_at?: string | null
          kind_run_id?: string | null
          note?: string | null
          oa_status?: string | null
          passage_sha256: string
          representative_item_id: string
          source_authors?: string[]
          source_kind?: string | null
          source_part?: string | null
          source_publisher?: string | null
          source_title?: string | null
          source_year?: number | null
          status: string
        }
        Update: {
          audience_level?: string | null
          audit_ref?: string
          audited_at?: string
          evidence?: NonNullable<Json>
          exam_id?: string
          field?: string | null
          grade?: never
          item_ids?: string[]
          kind_judged_at?: string | null
          kind_run_id?: string | null
          note?: string | null
          oa_status?: string | null
          passage_sha256?: string
          representative_item_id?: string
          source_authors?: string[]
          source_kind?: string | null
          source_part?: string | null
          source_publisher?: string | null
          source_title?: string | null
          source_year?: number | null
          status?: string
        }
        Relationships: []
      }
      knowledge_evidence: {
        Row: {
          applicability: string
          applicability_note: string | null
          attribution: string
          created_at: string
          created_by: string
          csat_passage_sha256: string | null
          evidence_level: string
          external_title: string | null
          external_url: string | null
          grade: string
          id: string
          item_id: string
          locator: string | null
          note: string | null
          research_source_id: string | null
          source_batch_id: string | null
          source_id: string | null
          source_type: string
        }
        ComputedFields: never
        Insert: {
          applicability?: string
          applicability_note?: string | null
          attribution: string
          created_at?: string
          created_by: string
          csat_passage_sha256?: string | null
          evidence_level?: string
          external_title?: string | null
          external_url?: string | null
          grade: string
          id?: string
          item_id: string
          locator?: string | null
          note?: string | null
          research_source_id?: string | null
          source_batch_id?: string | null
          source_id?: string | null
          source_type: string
        }
        Update: {
          applicability?: string
          applicability_note?: string | null
          attribution?: string
          created_at?: string
          created_by?: string
          csat_passage_sha256?: string | null
          evidence_level?: string
          external_title?: string | null
          external_url?: string | null
          grade?: string
          id?: string
          item_id?: string
          locator?: string | null
          note?: string | null
          research_source_id?: string | null
          source_batch_id?: string | null
          source_id?: string | null
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_evidence_csat_passage_sha256_fkey"
            columns: ["csat_passage_sha256"]
            isOneToOne: false
            referencedRelation: "knowledge_csat_origins"
            referencedColumns: ["passage_sha256"]
          },
          {
            foreignKeyName: "knowledge_evidence_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_evidence_research_source_id_fkey"
            columns: ["research_source_id"]
            isOneToOne: false
            referencedRelation: "knowledge_research_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_evidence_source_batch_id_source_id_fkey"
            columns: ["source_batch_id", "source_id"]
            isOneToOne: false
            referencedRelation: "methodology_sources"
            referencedColumns: ["batch_id", "id"]
          },
        ]
      }
      knowledge_gaps: {
        Row: {
          affected_count: number | null
          cause: string
          closed_at: string | null
          created_at: string
          id: string
          layer: string | null
          next_action: string
          question: string
          skill_ids: string[]
          status: string
        }
        ComputedFields: never
        Insert: {
          affected_count?: number | null
          cause: string
          closed_at?: string | null
          created_at?: string
          id?: string
          layer?: string | null
          next_action: string
          question: string
          skill_ids?: string[]
          status?: string
        }
        Update: {
          affected_count?: number | null
          cause?: string
          closed_at?: string | null
          created_at?: string
          id?: string
          layer?: string | null
          next_action?: string
          question?: string
          skill_ids?: string[]
          status?: string
        }
        Relationships: []
      }
      knowledge_inquiries: {
        Row: {
          conclusion_item_id: string | null
          created_at: string
          created_by: string
          id: string
          question: string
          skill_ids: string[]
          slug: string
          status: string
          uncertainty: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          conclusion_item_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          question: string
          skill_ids?: string[]
          slug: string
          status?: string
          uncertainty?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          conclusion_item_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          question?: string
          skill_ids?: string[]
          slug?: string
          status?: string
          uncertainty?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_inquiries_conclusion_item_id_fkey"
            columns: ["conclusion_item_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_inquiry_links: {
        Row: {
          created_at: string
          created_by: string
          evidence_id: string | null
          id: string
          inquiry_id: string
          item_id: string | null
          note: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          evidence_id?: string | null
          id?: string
          inquiry_id: string
          item_id?: string | null
          note?: string | null
          role: string
        }
        Update: {
          created_at?: string
          created_by?: string
          evidence_id?: string | null
          id?: string
          inquiry_id?: string
          item_id?: string | null
          note?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_inquiry_links_evidence_id_fkey"
            columns: ["evidence_id"]
            isOneToOne: false
            referencedRelation: "knowledge_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_inquiry_links_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "knowledge_inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_inquiry_links_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_items: {
        Row: {
          condition_ids: string[]
          created_at: string
          created_by: string
          efficacy: string
          evidence_version: number
          id: string
          kind: string | null
          layer: string
          product_modules: string[]
          skill_ids: string[]
          slug: string
          statement: string
          status: string
          status_reason: string | null
          title: string
          updated_at: string
          updated_by: string
          version: number
        }
        ComputedFields: never
        Insert: {
          condition_ids?: string[]
          created_at?: string
          created_by: string
          efficacy?: string
          evidence_version?: number
          id?: string
          kind?: string | null
          layer: string
          product_modules?: string[]
          skill_ids?: string[]
          slug: string
          statement: string
          status?: string
          status_reason?: string | null
          title: string
          updated_at?: string
          updated_by: string
          version?: number
        }
        Update: {
          condition_ids?: string[]
          created_at?: string
          created_by?: string
          efficacy?: string
          evidence_version?: number
          id?: string
          kind?: string | null
          layer?: string
          product_modules?: string[]
          skill_ids?: string[]
          slug?: string
          statement?: string
          status?: string
          status_reason?: string | null
          title?: string
          updated_at?: string
          updated_by?: string
          version?: number
        }
        Relationships: []
      }
      knowledge_links: {
        Row: {
          created_at: string
          created_by: string
          from_id: string
          id: string
          kind: string
          reason: string
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          from_id: string
          id?: string
          kind: string
          reason: string
          to_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          from_id?: string
          id?: string
          kind?: string
          reason?: string
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_links_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_links_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_research_sources: {
        Row: {
          citation: string
          created_at: string
          created_by: string
          design: string
          doi: string | null
          id: string
          l2_context: boolean | null
          note: string | null
          population: string | null
          url: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          citation: string
          created_at?: string
          created_by: string
          design: string
          doi?: string | null
          id?: string
          l2_context?: boolean | null
          note?: string | null
          population?: string | null
          url?: string | null
          year?: number | null
        }
        Update: {
          citation?: string
          created_at?: string
          created_by?: string
          design?: string
          doi?: string | null
          id?: string
          l2_context?: boolean | null
          note?: string | null
          population?: string | null
          url?: string | null
          year?: number | null
        }
        Relationships: []
      }
      knowledge_reviews: {
        Row: {
          at: string
          from_status: string | null
          id: number
          item_id: string
          reason: string | null
          reviewer: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          from_status?: string | null
          id?: never
          item_id: string
          reason?: string | null
          reviewer: string
          to_status: string
        }
        Update: {
          at?: string
          from_status?: string | null
          id?: never
          item_id?: string
          reason?: string | null
          reviewer?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_reviews_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_trials: {
        Row: {
          analyzed_at: string | null
          application_id: string
          created_at: string
          created_by: string
          design: NonNullable<Json>
          id: string
          result: string | null
          result_summary: string | null
          review_required_at: string | null
          review_required_reason: string | null
          sample_signature: string | null
          status: string
          synthetic: boolean
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string | null
          application_id: string
          created_at?: string
          created_by: string
          design: NonNullable<Json>
          id?: string
          result?: string | null
          result_summary?: string | null
          review_required_at?: string | null
          review_required_reason?: string | null
          sample_signature?: string | null
          status?: string
          synthetic?: boolean
        }
        Update: {
          analyzed_at?: string | null
          application_id?: string
          created_at?: string
          created_by?: string
          design?: NonNullable<Json>
          id?: string
          result?: string | null
          result_summary?: string | null
          review_required_at?: string | null
          review_required_reason?: string | null
          sample_signature?: string | null
          status?: string
          synthetic?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_trials_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "knowledge_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_workspace: {
        Row: {
          canon_version: string
          created_at: string
          id: string
          status: string
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          canon_version: string
          created_at?: string
          id?: string
          status?: string
          template_id: string
          user_id: string
        }
        Update: {
          canon_version?: string
          created_at?: string
          id?: string
          status?: string
          template_id?: string
          user_id?: string
        }
        Relationships: []
      }
      learner_workspace_plan: {
        Row: {
          as_of: string
          canon_version: string
          client_key: string
          created_at: string
          goal_version_id: number | null
          id: number
          note: string | null
          plan: NonNullable<Json>
          plan_version: number
          reason: string
          restored_from: number | null
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          canon_version: string
          client_key: string
          created_at?: string
          goal_version_id?: number | null
          id?: never
          note?: string | null
          plan: NonNullable<Json>
          plan_version: number
          reason: string
          restored_from?: number | null
          user_id: string
          workspace_id: string
        }
        Update: {
          as_of?: string
          canon_version?: string
          client_key?: string
          created_at?: string
          goal_version_id?: number | null
          id?: never
          note?: string | null
          plan?: NonNullable<Json>
          plan_version?: number
          reason?: string
          restored_from?: number | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_workspace_plan_goal_version_id_fkey"
            columns: ["goal_version_id"]
            isOneToOne: false
            referencedRelation: "csat_map_goal_version"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_workspace_plan_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "learner_workspace"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_decisions: {
        Row: {
          action: string
          applicability: NonNullable<Json>
          application_id: string | null
          application_version: number | null
          created_at: string
          evidence_ids: string[]
          find_task_id: string
          fingerprint: string
          focus: string | null
          id: number
          method_id: string | null
          method_version: number | null
          observation: NonNullable<Json>
          policy_version: string
          principle_id: string | null
          principle_version: number | null
          reason: string
          step_key: string
          synthetic: boolean
          task_id: string | null
          task_version: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          applicability?: NonNullable<Json>
          application_id?: string | null
          application_version?: number | null
          created_at?: string
          evidence_ids?: string[]
          find_task_id: string
          fingerprint: string
          focus?: string | null
          id?: number
          method_id?: string | null
          method_version?: number | null
          observation: NonNullable<Json>
          policy_version: string
          principle_id?: string | null
          principle_version?: number | null
          reason: string
          step_key: string
          synthetic?: boolean
          task_id?: string | null
          task_version?: number | null
          user_id: string
        }
        Update: {
          action?: string
          applicability?: NonNullable<Json>
          application_id?: string | null
          application_version?: number | null
          created_at?: string
          evidence_ids?: string[]
          find_task_id?: string
          fingerprint?: string
          focus?: string | null
          id?: number
          method_id?: string | null
          method_version?: number | null
          observation?: NonNullable<Json>
          policy_version?: string
          principle_id?: string | null
          principle_version?: number | null
          reason?: string
          step_key?: string
          synthetic?: boolean
          task_id?: string | null
          task_version?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_decisions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "knowledge_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_decisions_method_id_fkey"
            columns: ["method_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_decisions_principle_id_fkey"
            columns: ["principle_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_decisions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "knowledge_items"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_exposure_tracking: {
        Row: {
          id: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          started_at?: string
        }
        Update: {
          id?: number
          started_at?: string
        }
        Relationships: []
      }
      learning_exposures: {
        Row: {
          analysis_version: number | null
          client_exposure_id: string
          clock_suspect: boolean
          cue_id: string | null
          id: number
          item_ref: string
          kind: string
          lecture_digest: string | null
          lecture_version: number | null
          occurred_at: string
          received_at: string
          source: string
          synthetic: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_version?: number | null
          client_exposure_id: string
          clock_suspect?: boolean
          cue_id?: string | null
          id?: never
          item_ref: string
          kind: string
          lecture_digest?: string | null
          lecture_version?: number | null
          occurred_at: string
          received_at?: string
          source: string
          synthetic?: boolean
          user_id: string
        }
        Update: {
          analysis_version?: number | null
          client_exposure_id?: string
          clock_suspect?: boolean
          cue_id?: string | null
          id?: never
          item_ref?: string
          kind?: string
          lecture_digest?: string | null
          lecture_version?: number | null
          occurred_at?: string
          received_at?: string
          source?: string
          synthetic?: boolean
          user_id?: string
        }
        Relationships: []
      }
      learning_mutations: {
        Row: {
          applied_at: string
          client_mutation_id: string
          kind: string
          payload: NonNullable<Json>
          target: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          client_mutation_id: string
          kind: string
          payload: NonNullable<Json>
          target: string
          user_id: string
        }
        Update: {
          applied_at?: string
          client_mutation_id?: string
          kind?: string
          payload?: NonNullable<Json>
          target?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_records: {
        Row: {
          attempted_at: string | null
          id: string
          is_correct: boolean
          metadata: Json | null
          module: Database["public"]["Enums"]["module_id"]
          rating: number | null
          response_time_ms: number | null
          retrievability_before: number | null
          stability_delta: number | null
          user_id: string
          vocabulary_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          id?: string
          is_correct: boolean
          metadata?: Json | null
          module: Database["public"]["Enums"]["module_id"]
          rating?: number | null
          response_time_ms?: number | null
          retrievability_before?: number | null
          stability_delta?: number | null
          user_id: string
          vocabulary_id?: string | null
        }
        Update: {
          attempted_at?: string | null
          id?: string
          is_correct?: boolean
          metadata?: Json | null
          module?: Database["public"]["Enums"]["module_id"]
          rating?: number | null
          response_time_ms?: number | null
          retrievability_before?: number | null
          stability_delta?: number | null
          user_id?: string
          vocabulary_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_records_vocabulary_id_fkey"
            columns: ["vocabulary_id"]
            isOneToOne: false
            referencedRelation: "vocabularies"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_records_dedupe_backup_20261113: {
        Row: {
          attempted_at: string | null
          id: string | null
          is_correct: boolean | null
          metadata: Json | null
          module: Database["public"]["Enums"]["module_id"] | null
          rating: number | null
          response_time_ms: number | null
          retrievability_before: number | null
          stability_delta: number | null
          user_id: string | null
          vocabulary_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          id?: string | null
          is_correct?: boolean | null
          metadata?: Json | null
          module?: Database["public"]["Enums"]["module_id"] | null
          rating?: number | null
          response_time_ms?: number | null
          retrievability_before?: number | null
          stability_delta?: number | null
          user_id?: string | null
          vocabulary_id?: string | null
        }
        Update: {
          attempted_at?: string | null
          id?: string | null
          is_correct?: boolean | null
          metadata?: Json | null
          module?: Database["public"]["Enums"]["module_id"] | null
          rating?: number | null
          response_time_ms?: number | null
          retrievability_before?: number | null
          stability_delta?: number | null
          user_id?: string | null
          vocabulary_id?: string | null
        }
        Relationships: []
      }
      learning_sessions: {
        Row: {
          activity: string
          application_id: string | null
          client_kind: string
          client_session_id: string
          created_at: string
          deleted_at: string | null
          explanation_server_at: string | null
          explanation_viewed_at: string | null
          finished_at: string | null
          help_clock_suspect: boolean
          help_level: string | null
          help_received_at: string | null
          help_server_at: string | null
          id: string
          item_ref: string
          last_active_at: string
          phase: string
          revealed_at: string | null
          review_at: string | null
          stage: string
          started_at: string
          step: number
          steps: number
          synthetic: boolean
          task_key: string | null
          trial_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity: string
          application_id?: string | null
          client_kind?: string
          client_session_id: string
          created_at?: string
          deleted_at?: string | null
          explanation_server_at?: string | null
          explanation_viewed_at?: string | null
          finished_at?: string | null
          help_clock_suspect?: boolean
          help_level?: string | null
          help_received_at?: string | null
          help_server_at?: string | null
          id?: string
          item_ref: string
          last_active_at: string
          phase?: string
          revealed_at?: string | null
          review_at?: string | null
          stage?: string
          started_at: string
          step?: number
          steps?: number
          synthetic?: boolean
          task_key?: string | null
          trial_id?: string | null
          user_id: string
        }
        Update: {
          activity?: string
          application_id?: string | null
          client_kind?: string
          client_session_id?: string
          created_at?: string
          deleted_at?: string | null
          explanation_server_at?: string | null
          explanation_viewed_at?: string | null
          finished_at?: string | null
          help_clock_suspect?: boolean
          help_level?: string | null
          help_received_at?: string | null
          help_server_at?: string | null
          id?: string
          item_ref?: string
          last_active_at?: string
          phase?: string
          revealed_at?: string | null
          review_at?: string | null
          stage?: string
          started_at?: string
          step?: number
          steps?: number
          synthetic?: boolean
          task_key?: string | null
          trial_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_sessions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "knowledge_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_sessions_trial_id_fkey"
            columns: ["trial_id"]
            isOneToOne: false
            referencedRelation: "knowledge_trials"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_task_attempts: {
        Row: {
          activity: string | null
          answered_at: string
          application_id: string | null
          client_mutation_id: string | null
          content_hash: string | null
          exposure_order_at: string | null
          help_level: string | null
          id: number
          is_correct: boolean | null
          item_ref: string | null
          phase: string
          received_at: string | null
          response: NonNullable<Json>
          sec: number | null
          session_id: string | null
          synthetic: boolean
          task_key: string
          trial_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity?: string | null
          answered_at?: string
          application_id?: string | null
          client_mutation_id?: string | null
          content_hash?: string | null
          exposure_order_at?: string | null
          help_level?: string | null
          id?: never
          is_correct?: boolean | null
          item_ref?: string | null
          phase: string
          received_at?: string | null
          response?: NonNullable<Json>
          sec?: number | null
          session_id?: string | null
          synthetic?: boolean
          task_key: string
          trial_id?: string | null
          user_id: string
        }
        Update: {
          activity?: string | null
          answered_at?: string
          application_id?: string | null
          client_mutation_id?: string | null
          content_hash?: string | null
          exposure_order_at?: string | null
          help_level?: string | null
          id?: never
          is_correct?: boolean | null
          item_ref?: string | null
          phase?: string
          received_at?: string | null
          response?: NonNullable<Json>
          sec?: number | null
          session_id?: string | null
          synthetic?: boolean
          task_key?: string
          trial_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_task_attempts_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "knowledge_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_task_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_task_attempts_trial_id_fkey"
            columns: ["trial_id"]
            isOneToOne: false
            referencedRelation: "knowledge_trials"
            referencedColumns: ["id"]
          },
        ]
      }
      level_events: {
        Row: {
          created_at: string
          evidence: NonNullable<Json>
          from_level: number | null
          id: string
          kind: string
          snapshot_id: string | null
          to_level: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence?: NonNullable<Json>
          from_level?: number | null
          id?: string
          kind: string
          snapshot_id?: string | null
          to_level?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          evidence?: NonNullable<Json>
          from_level?: number | null
          id?: string
          kind?: string
          snapshot_id?: string | null
          to_level?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "level_events_from_level_fkey"
            columns: ["from_level"]
            isOneToOne: false
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
          {
            foreignKeyName: "level_events_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "user_level_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "level_events_to_level_fkey"
            columns: ["to_level"]
            isOneToOne: false
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
        ]
      }
      lexicon_clean: {
        Row: {
          frequency_rank: number | null
          gloss_en: string | null
          gloss_source: string | null
          ipa: string | null
          is_valid_word: boolean
          ko_source: string | null
          lang: string
          meaning_ko: string | null
          pos: string | null
          updated_at: string
          word: string
        }
        ComputedFields: never
        Insert: {
          frequency_rank?: number | null
          gloss_en?: string | null
          gloss_source?: string | null
          ipa?: string | null
          is_valid_word?: boolean
          ko_source?: string | null
          lang?: string
          meaning_ko?: string | null
          pos?: string | null
          updated_at?: string
          word: string
        }
        Update: {
          frequency_rank?: number | null
          gloss_en?: string | null
          gloss_source?: string | null
          ipa?: string | null
          is_valid_word?: boolean
          ko_source?: string | null
          lang?: string
          meaning_ko?: string | null
          pos?: string | null
          updated_at?: string
          word?: string
        }
        Relationships: []
      }
      lexicon_frequencies: {
        Row: {
          appears_every_year: boolean | null
          computed_at: string | null
          frequency_tier: number | null
          id: number
          lemma: string
          metadata: Json | null
          normalized_freq: number | null
          rank_in_source: number | null
          raw_count: number | null
          source_id: number
          year_from: number | null
          year_to: number | null
        }
        ComputedFields: never
        Insert: {
          appears_every_year?: boolean | null
          computed_at?: string | null
          frequency_tier?: number | null
          id?: number
          lemma: string
          metadata?: Json | null
          normalized_freq?: number | null
          rank_in_source?: number | null
          raw_count?: number | null
          source_id: number
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          appears_every_year?: boolean | null
          computed_at?: string | null
          frequency_tier?: number | null
          id?: number
          lemma?: string
          metadata?: Json | null
          normalized_freq?: number | null
          rank_in_source?: number | null
          raw_count?: number | null
          source_id?: number
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lexicon_frequencies_lemma_fkey"
            columns: ["lemma"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
          {
            foreignKeyName: "lexicon_frequencies_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "frequency_data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      lexicon_source_tags: {
        Row: {
          added_at: string | null
          lexicon_id: string
          metadata: Json | null
          source: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          lexicon_id: string
          metadata?: Json | null
          source: string
        }
        Update: {
          added_at?: string | null
          lexicon_id?: string
          metadata?: Json | null
          source?: string
        }
        Relationships: []
      }
      library_article_seed_catalog: {
        Row: {
          author: string | null
          created_at: string | null
          curation_meta: Json | null
          curation_status: string
          description: string | null
          feed_id: string | null
          feed_label: string | null
          fetched_at: string | null
          has_audio: boolean | null
          id: string
          imported_article_id: string | null
          imported_at: string | null
          imported_to_articles: boolean | null
          language: string | null
          published_at: string | null
          score_length: number | null
          score_level: number | null
          score_recency: number | null
          score_source: number | null
          score_total: number | null
          source: string
          source_id: string
          source_url: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          created_at?: string | null
          curation_meta?: Json | null
          curation_status?: string
          description?: string | null
          feed_id?: string | null
          feed_label?: string | null
          fetched_at?: string | null
          has_audio?: boolean | null
          id?: string
          imported_article_id?: string | null
          imported_at?: string | null
          imported_to_articles?: boolean | null
          language?: string | null
          published_at?: string | null
          score_length?: number | null
          score_level?: number | null
          score_recency?: number | null
          score_source?: number | null
          score_total?: number | null
          source: string
          source_id: string
          source_url?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          author?: string | null
          created_at?: string | null
          curation_meta?: Json | null
          curation_status?: string
          description?: string | null
          feed_id?: string | null
          feed_label?: string | null
          fetched_at?: string | null
          has_audio?: boolean | null
          id?: string
          imported_article_id?: string | null
          imported_at?: string | null
          imported_to_articles?: boolean | null
          language?: string | null
          published_at?: string | null
          score_length?: number | null
          score_level?: number | null
          score_recency?: number | null
          score_source?: number | null
          score_total?: number | null
          source?: string
          source_id?: string
          source_url?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "library_article_seed_catalog_imported_article_id_fkey"
            columns: ["imported_article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "library_article_seed_catalog_imported_article_id_fkey"
            columns: ["imported_article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      library_article_vocabularies: {
        Row: {
          base_learning_value: number
          context_pos: string | null
          first_sentence: string | null
          frequency_in_article: number
          library_article_id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          base_learning_value?: number
          context_pos?: string | null
          first_sentence?: string | null
          frequency_in_article?: number
          library_article_id: string
          word: string
        }
        Update: {
          base_learning_value?: number
          context_pos?: string | null
          first_sentence?: string | null
          frequency_in_article?: number
          library_article_id?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_article_vocabularies_library_article_id_fkey"
            columns: ["library_article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "library_article_vocabularies_library_article_id_fkey"
            columns: ["library_article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      library_articles: {
        Row: {
          adapted_from_id: string | null
          article_v_level: number | null
          audio_url: string | null
          author: string | null
          category_tags: string[] | null
          cefr_confidence: number | null
          cefr_level: string | null
          comfortable_from_v: number | null
          compose_batch_id: string | null
          composed_spec: Json | null
          content: string
          content_hash: string | null
          copyright_safe_in_kr: boolean
          cover_image_meta: Json | null
          cover_image_url: string | null
          cover_verified_at: string | null
          created_at: string
          csat_fit: Json | null
          display_only: boolean
          feed_id: string | null
          feed_label: string | null
          id: string
          language: string
          lexical_coverage: Json | null
          lexical_noise: number | null
          license: string
          license_class: string | null
          llm_cost_usd: number | null
          published_at: string | null
          readable_from_v: number | null
          reading_minutes: number | null
          register: string | null
          source: string
          source_fetched_at: string | null
          source_id: string
          source_url: string | null
          status: string
          status_message: string | null
          syntax_score: Json | null
          title: string
          updated_at: string
          vrl_calculated_at: string | null
          vrl_components: Json | null
          word_count: number | null
          csat_source_input_fingerprint: string | null
        }
        ComputedFields: "csat_source_input_fingerprint"
        Insert: {
          adapted_from_id?: string | null
          article_v_level?: number | null
          audio_url?: string | null
          author?: string | null
          category_tags?: string[] | null
          cefr_confidence?: number | null
          cefr_level?: string | null
          comfortable_from_v?: number | null
          compose_batch_id?: string | null
          composed_spec?: Json | null
          content: string
          content_hash?: string | null
          copyright_safe_in_kr?: boolean
          cover_image_meta?: Json | null
          cover_image_url?: string | null
          cover_verified_at?: string | null
          created_at?: string
          csat_fit?: Json | null
          display_only?: boolean
          feed_id?: string | null
          feed_label?: string | null
          id?: string
          language?: string
          lexical_coverage?: Json | null
          lexical_noise?: number | null
          license: string
          license_class?: string | null
          llm_cost_usd?: number | null
          published_at?: string | null
          readable_from_v?: number | null
          reading_minutes?: number | null
          register?: string | null
          source: string
          source_fetched_at?: string | null
          source_id: string
          source_url?: string | null
          status?: string
          status_message?: string | null
          syntax_score?: Json | null
          title: string
          updated_at?: string
          vrl_calculated_at?: string | null
          vrl_components?: Json | null
          word_count?: number | null
        }
        Update: {
          adapted_from_id?: string | null
          article_v_level?: number | null
          audio_url?: string | null
          author?: string | null
          category_tags?: string[] | null
          cefr_confidence?: number | null
          cefr_level?: string | null
          comfortable_from_v?: number | null
          compose_batch_id?: string | null
          composed_spec?: Json | null
          content?: string
          content_hash?: string | null
          copyright_safe_in_kr?: boolean
          cover_image_meta?: Json | null
          cover_image_url?: string | null
          cover_verified_at?: string | null
          created_at?: string
          csat_fit?: Json | null
          display_only?: boolean
          feed_id?: string | null
          feed_label?: string | null
          id?: string
          language?: string
          lexical_coverage?: Json | null
          lexical_noise?: number | null
          license?: string
          license_class?: string | null
          llm_cost_usd?: number | null
          published_at?: string | null
          readable_from_v?: number | null
          reading_minutes?: number | null
          register?: string | null
          source?: string
          source_fetched_at?: string | null
          source_id?: string
          source_url?: string | null
          status?: string
          status_message?: string | null
          syntax_score?: Json | null
          title?: string
          updated_at?: string
          vrl_calculated_at?: string | null
          vrl_components?: Json | null
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "library_articles_adapted_from_id_fkey"
            columns: ["adapted_from_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "library_articles_adapted_from_id_fkey"
            columns: ["adapted_from_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_articles_compose_batch_id_fkey"
            columns: ["compose_batch_id"]
            isOneToOne: false
            referencedRelation: "article_compose_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      library_book_vocabularies: {
        Row: {
          base_learning_value: number
          chapter_idx: number
          context_pos: string | null
          created_at: string
          first_sentence: string | null
          frequency_in_book: number
          frequency_in_chapter: number
          id: string
          lemma: string | null
          library_book_id: string
          noise_kind: string | null
          resolved_lang: string | null
          resolved_via: string | null
          resolved_word: string | null
          word: string
        }
        ComputedFields: never
        Insert: {
          base_learning_value?: number
          chapter_idx: number
          context_pos?: string | null
          created_at?: string
          first_sentence?: string | null
          frequency_in_book?: number
          frequency_in_chapter?: number
          id?: string
          lemma?: string | null
          library_book_id: string
          noise_kind?: string | null
          resolved_lang?: string | null
          resolved_via?: string | null
          resolved_word?: string | null
          word: string
        }
        Update: {
          base_learning_value?: number
          chapter_idx?: number
          context_pos?: string | null
          created_at?: string
          first_sentence?: string | null
          frequency_in_book?: number
          frequency_in_chapter?: number
          id?: string
          lemma?: string | null
          library_book_id?: string
          noise_kind?: string | null
          resolved_lang?: string | null
          resolved_via?: string | null
          resolved_word?: string | null
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_book_vocabularies_lemma_fkey"
            columns: ["lemma"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
          {
            foreignKeyName: "library_book_vocabularies_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      library_books: {
        Row: {
          audio_url: string | null
          author: string | null
          author_birth_year: number | null
          author_death_year: number | null
          book_v_level: number | null
          book_vrl_score: number | null
          category_tags: string[] | null
          cefr_band: string | null
          cefr_confidence: number | null
          cefr_level: string | null
          cefrj_confidence: number | null
          cefrj_level: string | null
          chapter_count: number | null
          comfortable_from_v: number | null
          copyright_safe_in_kr: boolean
          cover_from: string | null
          cover_image_url: string | null
          cover_to: string | null
          created_at: string
          curation_meta_status: string
          curation_metadata: Json | null
          flesch_kincaid_grade: number | null
          flesch_reading_ease: number | null
          id: string
          illustrations: Json | null
          is_picture_book: boolean | null
          language: string
          lexical_coverage: Json | null
          lexile_measure: number | null
          lexile_source: string | null
          librivox_audio: Json | null
          license: string
          llm_cost_usd: number | null
          original_publish_year: number | null
          published_at: string | null
          readability_computed_at: string | null
          readable_from_v: number | null
          reading_minutes: number | null
          recommended_order: number | null
          search_vector: unknown
          source: string
          source_fetched_at: string | null
          source_id: string | null
          source_url: string | null
          status: string
          status_message: string | null
          syntax_score: Json | null
          title: string
          updated_at: string
          v_level_centroid_precise: number | null
          vrl_calculated_at: string | null
          vrl_components: Json | null
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          author?: string | null
          author_birth_year?: number | null
          author_death_year?: number | null
          book_v_level?: number | null
          book_vrl_score?: number | null
          category_tags?: string[] | null
          cefr_band?: never
          cefr_confidence?: number | null
          cefr_level?: string | null
          cefrj_confidence?: number | null
          cefrj_level?: string | null
          chapter_count?: number | null
          comfortable_from_v?: number | null
          copyright_safe_in_kr?: boolean
          cover_from?: string | null
          cover_image_url?: string | null
          cover_to?: string | null
          created_at?: string
          curation_meta_status?: string
          curation_metadata?: Json | null
          flesch_kincaid_grade?: number | null
          flesch_reading_ease?: number | null
          id?: string
          illustrations?: Json | null
          is_picture_book?: never
          language?: string
          lexical_coverage?: Json | null
          lexile_measure?: number | null
          lexile_source?: string | null
          librivox_audio?: Json | null
          license: string
          llm_cost_usd?: number | null
          original_publish_year?: number | null
          published_at?: string | null
          readability_computed_at?: string | null
          readable_from_v?: number | null
          reading_minutes?: number | null
          recommended_order?: number | null
          search_vector?: unknown
          source: string
          source_fetched_at?: string | null
          source_id?: string | null
          source_url?: string | null
          status?: string
          status_message?: string | null
          syntax_score?: Json | null
          title: string
          updated_at?: string
          v_level_centroid_precise?: number | null
          vrl_calculated_at?: string | null
          vrl_components?: Json | null
          word_count?: number | null
        }
        Update: {
          audio_url?: string | null
          author?: string | null
          author_birth_year?: number | null
          author_death_year?: number | null
          book_v_level?: number | null
          book_vrl_score?: number | null
          category_tags?: string[] | null
          cefr_band?: never
          cefr_confidence?: number | null
          cefr_level?: string | null
          cefrj_confidence?: number | null
          cefrj_level?: string | null
          chapter_count?: number | null
          comfortable_from_v?: number | null
          copyright_safe_in_kr?: boolean
          cover_from?: string | null
          cover_image_url?: string | null
          cover_to?: string | null
          created_at?: string
          curation_meta_status?: string
          curation_metadata?: Json | null
          flesch_kincaid_grade?: number | null
          flesch_reading_ease?: number | null
          id?: string
          illustrations?: Json | null
          is_picture_book?: never
          language?: string
          lexical_coverage?: Json | null
          lexile_measure?: number | null
          lexile_source?: string | null
          librivox_audio?: Json | null
          license?: string
          llm_cost_usd?: number | null
          original_publish_year?: number | null
          published_at?: string | null
          readability_computed_at?: string | null
          readable_from_v?: number | null
          reading_minutes?: number | null
          recommended_order?: number | null
          search_vector?: unknown
          source?: string
          source_fetched_at?: string | null
          source_id?: string | null
          source_url?: string | null
          status?: string
          status_message?: string | null
          syntax_score?: Json | null
          title?: string
          updated_at?: string
          v_level_centroid_precise?: number | null
          vrl_calculated_at?: string | null
          vrl_components?: Json | null
          word_count?: number | null
        }
        Relationships: []
      }
      library_chapter_quiz: {
        Row: {
          book_v_level: number | null
          chapter_idx: number
          correct_index: number
          created_at: string
          id: string
          library_book_id: string
          options: NonNullable<Json>
          q_order: number
          question: string
          question_ko: string | null
          source_sentence_idx: number | null
          source_snippet: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          book_v_level?: number | null
          chapter_idx: number
          correct_index: number
          created_at?: string
          id?: string
          library_book_id: string
          options: NonNullable<Json>
          q_order: number
          question: string
          question_ko?: string | null
          source_sentence_idx?: number | null
          source_snippet?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          book_v_level?: number | null
          chapter_idx?: number
          correct_index?: number
          created_at?: string
          id?: string
          library_book_id?: string
          options?: NonNullable<Json>
          q_order?: number
          question?: string
          question_ko?: string | null
          source_sentence_idx?: number | null
          source_snippet?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_chapter_quiz_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      library_chapters_master: {
        Row: {
          cefr_level: string | null
          chapter_idx: number
          chapter_title: string | null
          chapter_v_level: number | null
          content_hash: string
          created_at: string
          group_label: string | null
          id: string
          library_book_id: string
          paragraph_offsets: number[]
          sentence_offsets: number[]
          source_href: string | null
          word_count: number
        }
        ComputedFields: never
        Insert: {
          cefr_level?: string | null
          chapter_idx: number
          chapter_title?: string | null
          chapter_v_level?: number | null
          content_hash: string
          created_at?: string
          group_label?: string | null
          id?: string
          library_book_id: string
          paragraph_offsets?: number[]
          sentence_offsets?: number[]
          source_href?: string | null
          word_count: number
        }
        Update: {
          cefr_level?: string | null
          chapter_idx?: number
          chapter_title?: string | null
          chapter_v_level?: number | null
          content_hash?: string
          created_at?: string
          group_label?: string | null
          id?: string
          library_book_id?: string
          paragraph_offsets?: number[]
          sentence_offsets?: number[]
          source_href?: string | null
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "library_chapters_master_content_hash_fkey"
            columns: ["content_hash"]
            isOneToOne: false
            referencedRelation: "content_chunks"
            referencedColumns: ["hash"]
          },
          {
            foreignKeyName: "library_chapters_master_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      library_seed_catalog: {
        Row: {
          author: string | null
          author_birth_year: number | null
          author_death_year: number | null
          cover_url: string | null
          curation_meta: Json | null
          curation_status: string
          dedup_key: string | null
          description: string | null
          enriched_at: string | null
          est_v_level: number | null
          fetched_at: string | null
          genre: string | null
          id: string
          imported_book_id: string | null
          imported_to_books: boolean | null
          language: string | null
          popularity_rank: number | null
          published_year: number | null
          reading_time_minutes: number | null
          source: string
          source_id: string
          source_url: string | null
          subjects: string[] | null
          title: string
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          author_birth_year?: number | null
          author_death_year?: number | null
          cover_url?: string | null
          curation_meta?: Json | null
          curation_status?: string
          dedup_key?: never
          description?: string | null
          enriched_at?: string | null
          est_v_level?: number | null
          fetched_at?: string | null
          genre?: string | null
          id?: string
          imported_book_id?: string | null
          imported_to_books?: boolean | null
          language?: string | null
          popularity_rank?: number | null
          published_year?: number | null
          reading_time_minutes?: number | null
          source: string
          source_id: string
          source_url?: string | null
          subjects?: string[] | null
          title: string
          word_count?: number | null
        }
        Update: {
          author?: string | null
          author_birth_year?: number | null
          author_death_year?: number | null
          cover_url?: string | null
          curation_meta?: Json | null
          curation_status?: string
          dedup_key?: never
          description?: string | null
          enriched_at?: string | null
          est_v_level?: number | null
          fetched_at?: string | null
          genre?: string | null
          id?: string
          imported_book_id?: string | null
          imported_to_books?: boolean | null
          language?: string | null
          popularity_rank?: number | null
          published_year?: number | null
          reading_time_minutes?: number | null
          source?: string
          source_id?: string
          source_url?: string | null
          subjects?: string[] | null
          title?: string
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "library_seed_catalog_imported_book_id_fkey"
            columns: ["imported_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      library_source_catalogs: {
        Row: {
          api_endpoint: string | null
          catalog_size: number | null
          catalog_url: string | null
          cefrj_auto_assign_tier: string | null
          composite_score: number
          copyright_safe_in_kr: boolean
          created_at: string
          description: string | null
          display_name: string
          documentation_url: string | null
          id: string
          is_enabled: boolean
          is_implemented: boolean
          license_summary: string
          notes: string | null
          quality_api: number
          quality_learning: number
          quality_license: number
          quality_metadata: number
          quality_text: number
          quality_volume: number
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_endpoint?: string | null
          catalog_size?: number | null
          catalog_url?: string | null
          cefrj_auto_assign_tier?: string | null
          composite_score?: number
          copyright_safe_in_kr: boolean
          created_at?: string
          description?: string | null
          display_name: string
          documentation_url?: string | null
          id?: string
          is_enabled?: boolean
          is_implemented?: boolean
          license_summary: string
          notes?: string | null
          quality_api: number
          quality_learning: number
          quality_license: number
          quality_metadata: number
          quality_text: number
          quality_volume: number
          source: string
          updated_at?: string
        }
        Update: {
          api_endpoint?: string | null
          catalog_size?: number | null
          catalog_url?: string | null
          cefrj_auto_assign_tier?: string | null
          composite_score?: number
          copyright_safe_in_kr?: boolean
          created_at?: string
          description?: string | null
          display_name?: string
          documentation_url?: string | null
          id?: string
          is_enabled?: boolean
          is_implemented?: boolean
          license_summary?: string
          notes?: string | null
          quality_api?: number
          quality_learning?: number
          quality_license?: number
          quality_metadata?: number
          quality_text?: number
          quality_volume?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      methodology_batches: {
        Row: {
          created_at: string
          id: string
          imported_by: string
          parent_id: string | null
          schema_version: number
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          imported_by: string
          parent_id?: string | null
          schema_version: number
          verified_at: string
        }
        Update: {
          created_at?: string
          id?: string
          imported_by?: string
          parent_id?: string | null
          schema_version?: number
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_batches_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      methodology_channels: {
        Row: {
          batch_id: string
          expertIds: string[]
          id: string
          name: string
          relationship: string
          url: string
          verificationSourceIds: string[]
          verifiedAt: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          expertIds: string[]
          id: string
          name: string
          relationship: string
          url: string
          verificationSourceIds: string[]
          verifiedAt: string
        }
        Update: {
          batch_id?: string
          expertIds?: string[]
          id?: string
          name?: string
          relationship?: string
          url?: string
          verificationSourceIds?: string[]
          verifiedAt?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_channels_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      methodology_claims: {
        Row: {
          attribution: string
          batch_id: string
          id: string
          kind: string
          methodId: string
          ordinal: number
          text: string
        }
        ComputedFields: never
        Insert: {
          attribution: string
          batch_id: string
          id: string
          kind: string
          methodId: string
          ordinal: number
          text: string
        }
        Update: {
          attribution?: string
          batch_id?: string
          id?: string
          kind?: string
          methodId?: string
          ordinal?: number
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_claims_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "methodology_claims_batch_id_methodId_fkey"
            columns: ["batch_id", "methodId"]
            isOneToOne: false
            referencedRelation: "methodology_methods"
            referencedColumns: ["batch_id", "id"]
          },
        ]
      }
      methodology_evidence: {
        Row: {
          batch_id: string
          claimId: string
          expertIds: string[]
          id: string
          locator: NonNullable<Json>
          note: string
          sourceId: string
          sourceRevision: string
          stance: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          claimId: string
          expertIds: string[]
          id: string
          locator: NonNullable<Json>
          note: string
          sourceId: string
          sourceRevision: string
          stance: string
        }
        Update: {
          batch_id?: string
          claimId?: string
          expertIds?: string[]
          id?: string
          locator?: NonNullable<Json>
          note?: string
          sourceId?: string
          sourceRevision?: string
          stance?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_evidence_batch_id_claimId_fkey"
            columns: ["batch_id", "claimId"]
            isOneToOne: false
            referencedRelation: "methodology_claims"
            referencedColumns: ["batch_id", "id"]
          },
          {
            foreignKeyName: "methodology_evidence_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "methodology_evidence_batch_id_sourceId_sourceRevision_fkey"
            columns: ["batch_id", "sourceId", "sourceRevision"]
            isOneToOne: false
            referencedRelation: "methodology_sources"
            referencedColumns: ["batch_id", "id", "revision"]
          },
        ]
      }
      methodology_experts: {
        Row: {
          batch_id: string
          id: string
          name: string
          organization: string
          profileSourceIds: string[]
          researchStatus: string
          specialties: string[]
          verifiedAt: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          id: string
          name: string
          organization: string
          profileSourceIds: string[]
          researchStatus: string
          specialties: string[]
          verifiedAt: string
        }
        Update: {
          batch_id?: string
          id?: string
          name?: string
          organization?: string
          profileSourceIds?: string[]
          researchStatus?: string
          specialties?: string[]
          verifiedAt?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_experts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      methodology_gaps: {
        Row: {
          batch_id: string
          id: string
          nextAction: string
          question: string
          taxonomyIds: string[]
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          id: string
          nextAction: string
          question: string
          taxonomyIds: string[]
        }
        Update: {
          batch_id?: string
          id?: string
          nextAction?: string
          question?: string
          taxonomyIds?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "methodology_gaps_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      methodology_methods: {
        Row: {
          batch_id: string
          efficacy: string
          id: string
          productApplications: string[]
          review: string
          reviewedAt: string | null
          reviewedBy: string | null
          statement: string
          taxonomyIds: string[]
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          efficacy: string
          id: string
          productApplications: string[]
          review: string
          reviewedAt?: string | null
          reviewedBy?: string | null
          statement: string
          taxonomyIds: string[]
        }
        Update: {
          batch_id?: string
          efficacy?: string
          id?: string
          productApplications?: string[]
          review?: string
          reviewedAt?: string | null
          reviewedBy?: string | null
          statement?: string
          taxonomyIds?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "methodology_methods_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      methodology_relations: {
        Row: {
          batch_id: string
          evidenceIds: string[]
          fromId: string
          id: string
          kind: string
          reason: string
          review: string
          toId: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          evidenceIds: string[]
          fromId: string
          id: string
          kind: string
          reason: string
          review: string
          toId: string
        }
        Update: {
          batch_id?: string
          evidenceIds?: string[]
          fromId?: string
          id?: string
          kind?: string
          reason?: string
          review?: string
          toId?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_relations_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "methodology_relations_batch_id_fromId_fkey"
            columns: ["batch_id", "fromId"]
            isOneToOne: false
            referencedRelation: "methodology_methods"
            referencedColumns: ["batch_id", "id"]
          },
          {
            foreignKeyName: "methodology_relations_batch_id_toId_fkey"
            columns: ["batch_id", "toId"]
            isOneToOne: false
            referencedRelation: "methodology_methods"
            referencedColumns: ["batch_id", "id"]
          },
        ]
      }
      methodology_sources: {
        Row: {
          access: string
          batch_id: string
          channelId: string | null
          durationSeconds: number | null
          expertIds: string[]
          id: string
          kind: string
          originGroup: string
          priority: string
          priorityReason: string
          publishedAt: string | null
          revision: string
          rights: string
          rightsBasis: string
          taxonomyIds: string[]
          title: string
          url: string
          verifiedAt: string
        }
        ComputedFields: never
        Insert: {
          access: string
          batch_id: string
          channelId?: string | null
          durationSeconds?: number | null
          expertIds: string[]
          id: string
          kind: string
          originGroup: string
          priority: string
          priorityReason: string
          publishedAt?: string | null
          revision: string
          rights: string
          rightsBasis: string
          taxonomyIds: string[]
          title: string
          url: string
          verifiedAt: string
        }
        Update: {
          access?: string
          batch_id?: string
          channelId?: string | null
          durationSeconds?: number | null
          expertIds?: string[]
          id?: string
          kind?: string
          originGroup?: string
          priority?: string
          priorityReason?: string
          publishedAt?: string | null
          revision?: string
          rights?: string
          rightsBasis?: string
          taxonomyIds?: string[]
          title?: string
          url?: string
          verifiedAt?: string
        }
        Relationships: [
          {
            foreignKeyName: "methodology_sources_batch_id_channelId_fkey"
            columns: ["batch_id", "channelId"]
            isOneToOne: false
            referencedRelation: "methodology_channels"
            referencedColumns: ["batch_id", "id"]
          },
          {
            foreignKeyName: "methodology_sources_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      methodology_taxonomy: {
        Row: {
          batch_id: string
          dimension: string
          id: string
          label: string
          parentId: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          dimension: string
          id: string
          label: string
          parentId?: string | null
        }
        Update: {
          batch_id?: string
          dimension?: string
          id?: string
          label?: string
          parentId?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "methodology_taxonomy_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "methodology_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "methodology_taxonomy_batch_id_parentId_fkey"
            columns: ["batch_id", "parentId"]
            isOneToOne: false
            referencedRelation: "methodology_taxonomy"
            referencedColumns: ["batch_id", "id"]
          },
        ]
      }
      noise_blacklist: {
        Row: {
          category: string
          created_at: string | null
          form: string
          is_blocking: boolean
          note: string | null
          released_reason: string | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          form: string
          is_blocking?: boolean
          note?: string | null
          released_reason?: string | null
          source?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          form?: string
          is_blocking?: boolean
          note?: string | null
          released_reason?: string | null
          source?: string | null
        }
        Relationships: []
      }
      pd_comic_issues: {
        Row: {
          acquire_pages: number | null
          attempts: number
          cover_url: string | null
          created_at: string
          id: string
          issue_no: number | null
          kind: string | null
          last_error: string | null
          last_run_at: string | null
          library_book_id: string | null
          modernize_env: string | null
          modernize_model: string | null
          modernize_track: string | null
          panels_total: number
          pd_basis: string | null
          pd_checked_at: string | null
          pd_checked_by: string | null
          pd_evidence_url: string | null
          published_at: string | null
          published_year: number | null
          qc: Json | null
          series_key: string | null
          series_title: string | null
          slug: string
          source_adapter: string
          source_identifier: string
          source_url: string | null
          status: string
          title: string
          updated_at: string
          v_level: number | null
        }
        ComputedFields: never
        Insert: {
          acquire_pages?: number | null
          attempts?: number
          cover_url?: string | null
          created_at?: string
          id?: string
          issue_no?: number | null
          kind?: string | null
          last_error?: string | null
          last_run_at?: string | null
          library_book_id?: string | null
          modernize_env?: string | null
          modernize_model?: string | null
          modernize_track?: string | null
          panels_total?: number
          pd_basis?: string | null
          pd_checked_at?: string | null
          pd_checked_by?: string | null
          pd_evidence_url?: string | null
          published_at?: string | null
          published_year?: number | null
          qc?: Json | null
          series_key?: string | null
          series_title?: string | null
          slug: string
          source_adapter: string
          source_identifier: string
          source_url?: string | null
          status?: string
          title: string
          updated_at?: string
          v_level?: number | null
        }
        Update: {
          acquire_pages?: number | null
          attempts?: number
          cover_url?: string | null
          created_at?: string
          id?: string
          issue_no?: number | null
          kind?: string | null
          last_error?: string | null
          last_run_at?: string | null
          library_book_id?: string | null
          modernize_env?: string | null
          modernize_model?: string | null
          modernize_track?: string | null
          panels_total?: number
          pd_basis?: string | null
          pd_checked_at?: string | null
          pd_checked_by?: string | null
          pd_evidence_url?: string | null
          published_at?: string | null
          published_year?: number | null
          qc?: Json | null
          series_key?: string | null
          series_title?: string | null
          slug?: string
          source_adapter?: string
          source_identifier?: string
          source_url?: string | null
          status?: string
          title?: string
          updated_at?: string
          v_level?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pd_comic_issues_kind_fkey"
            columns: ["kind"]
            isOneToOne: false
            referencedRelation: "pd_comic_kinds"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "pd_comic_issues_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pd_comic_issues_series_key_fkey"
            columns: ["series_key"]
            isOneToOne: false
            referencedRelation: "pd_comic_series"
            referencedColumns: ["key"]
          },
        ]
      }
      pd_comic_kinds: {
        Row: {
          blurb: string | null
          created_at: string
          key: string
          label: string
          learner_note: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          blurb?: string | null
          created_at?: string
          key: string
          label: string
          learner_note?: string | null
          sort_order: number
        }
        Update: {
          blurb?: string | null
          created_at?: string
          key?: string
          label?: string
          learner_note?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      pd_comic_panels: {
        Row: {
          bubbles: NonNullable<Json>
          created_at: string
          id: string
          image_url: string
          issue_id: string
          panel_order: number
          restore_params: Json | null
          source_box: Json | null
          source_page_no: number
          target_vocab: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bubbles?: NonNullable<Json>
          created_at?: string
          id?: string
          image_url: string
          issue_id: string
          panel_order: number
          restore_params?: Json | null
          source_box?: Json | null
          source_page_no: number
          target_vocab?: string[]
          updated_at?: string
        }
        Update: {
          bubbles?: NonNullable<Json>
          created_at?: string
          id?: string
          image_url?: string
          issue_id?: string
          panel_order?: number
          restore_params?: Json | null
          source_box?: Json | null
          source_page_no?: number
          target_vocab?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pd_comic_panels_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "pd_comic_issues"
            referencedColumns: ["id"]
          },
        ]
      }
      pd_comic_series: {
        Row: {
          blurb: string | null
          cover_url: string | null
          created_at: string
          key: string
          kind: string
          publisher: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blurb?: string | null
          cover_url?: string | null
          created_at?: string
          key: string
          kind: string
          publisher?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          blurb?: string | null
          cover_url?: string | null
          created_at?: string
          key?: string
          kind?: string
          publisher?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pd_comic_series_kind_fkey"
            columns: ["kind"]
            isOneToOne: false
            referencedRelation: "pd_comic_kinds"
            referencedColumns: ["key"]
          },
        ]
      }
      pending_words: {
        Row: {
          admin_note: string | null
          context_snippet: string | null
          created_at: string | null
          doc_freq: number
          encounter_count: number
          id: string
          lemma: string
          resolved_at: string | null
          status: string
          surface: string | null
          text_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          context_snippet?: string | null
          created_at?: string | null
          doc_freq?: number
          encounter_count?: number
          id?: string
          lemma: string
          resolved_at?: string | null
          status?: string
          surface?: string | null
          text_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          admin_note?: string | null
          context_snippet?: string | null
          created_at?: string | null
          doc_freq?: number
          encounter_count?: number
          id?: string
          lemma?: string
          resolved_at?: string | null
          status?: string
          surface?: string | null
          text_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pending_words_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_words_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      proper_noun_forms: {
        Row: {
          book_count: number | null
          created_at: string
          evidence: string
          form: string
          occurrences: number | null
        }
        ComputedFields: never
        Insert: {
          book_count?: number | null
          created_at?: string
          evidence: string
          form: string
          occurrences?: number | null
        }
        Update: {
          book_count?: number | null
          created_at?: string
          evidence?: string
          form?: string
          occurrences?: number | null
        }
        Relationships: []
      }
      quality_drift_checks: {
        Row: {
          book_id: string
          checked_at: string
          drift: number | null
          failed_reason: string | null
        }
        ComputedFields: never
        Insert: {
          book_id: string
          checked_at?: string
          drift?: number | null
          failed_reason?: string | null
        }
        Update: {
          book_id?: string
          checked_at?: string
          drift?: number | null
          failed_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quality_drift_checks_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: true
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      quality_metrics: {
        Row: {
          dims: NonNullable<Json>
          id: number
          measured_at: string
          metric: string
          stage: string
          value: number
        }
        ComputedFields: never
        Insert: {
          dims?: NonNullable<Json>
          id?: never
          measured_at?: string
          metric: string
          stage: string
          value: number
        }
        Update: {
          dims?: NonNullable<Json>
          id?: never
          measured_at?: string
          metric?: string
          stage?: string
          value?: number
        }
        Relationships: []
      }
      quiz_questions: {
        Row: {
          correct_index: number
          created_at: string | null
          id: string
          item_role: string | null
          options: NonNullable<Json>
          question: string
          question_ko: string | null
          source_sentence_idx: number | null
          source_snippet: string | null
          text_id: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          correct_index: number
          created_at?: string | null
          id?: string
          item_role?: string | null
          options: NonNullable<Json>
          question: string
          question_ko?: string | null
          source_sentence_idx?: number | null
          source_snippet?: string | null
          text_id: string
          type?: string
          user_id: string
        }
        Update: {
          correct_index?: number
          created_at?: string | null
          id?: string
          item_role?: string | null
          options?: NonNullable<Json>
          question?: string
          question_ko?: string | null
          source_sentence_idx?: number | null
          source_snippet?: string | null
          text_id?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_questions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_fluency_log: {
        Row: {
          comprehension_ok: boolean | null
          created_at: string
          ended_at: string | null
          id: string
          is_rereading: boolean
          kind: string
          ref_id: string
          started_at: string
          user_id: string
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          comprehension_ok?: boolean | null
          created_at?: string
          ended_at?: string | null
          id?: string
          is_rereading?: boolean
          kind: string
          ref_id: string
          started_at?: string
          user_id: string
          word_count?: number | null
        }
        Update: {
          comprehension_ok?: boolean | null
          created_at?: string
          ended_at?: string | null
          id?: string
          is_rereading?: boolean
          kind?: string
          ref_id?: string
          started_at?: string
          user_id?: string
          word_count?: number | null
        }
        Relationships: []
      }
      reading_goal_revision: {
        Row: {
          action: string
          goal_id: string
          id: number
          lifecycle: string
          previous_revision: number | null
          recorded_at: string
          request_key: string
          revision: number
          template_id: string
          template_version: number
          user_id: string
          reading_goal_revision_json: Json | null
        }
        ComputedFields: "reading_goal_revision_json"
        Insert: {
          action: string
          goal_id: string
          id?: never
          lifecycle: string
          previous_revision?: number | null
          recorded_at?: string
          request_key: string
          revision: number
          template_id: string
          template_version: number
          user_id: string
        }
        Update: {
          action?: string
          goal_id?: string
          id?: never
          lifecycle?: string
          previous_revision?: number | null
          recorded_at?: string
          request_key?: string
          revision?: number
          template_id?: string
          template_version?: number
          user_id?: string
        }
        Relationships: []
      }
      reading_product_order_revision: {
        Row: {
          order_hash: string
          order_id: string
          order_revision: number
          registered_at: string
          registered_by: string
        }
        ComputedFields: never
        Insert: {
          order_hash: string
          order_id: string
          order_revision: number
          registered_at?: string
          registered_by: string
        }
        Update: {
          order_hash?: string
          order_id?: string
          order_revision?: number
          registered_at?: string
          registered_by?: string
        }
        Relationships: []
      }
      reading_production_agent_review: {
        Row: {
          approved_at: string
          group_id: string
          producer_agent: string
          receipt: NonNullable<Json>
          receipt_hash: string
          reviewer_id: string
          snapshot_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          group_id: string
          producer_agent: string
          receipt: NonNullable<Json>
          receipt_hash: string
          reviewer_id: string
          snapshot_id: string
        }
        Update: {
          approved_at?: string
          group_id?: string
          producer_agent?: string
          receipt?: NonNullable<Json>
          receipt_hash?: string
          reviewer_id?: string
          snapshot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_production_agent_review_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "reading_production_agent_reviewer"
            referencedColumns: ["reviewer_id"]
          },
        ]
      }
      reading_production_agent_reviewer: {
        Row: {
          active: boolean
          agent: string
          public_key: string
          registered_at: string
          registered_by: string
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          agent: string
          public_key: string
          registered_at?: string
          registered_by: string
          reviewer_id?: string
        }
        Update: {
          active?: boolean
          agent?: string
          public_key?: string
          registered_at?: string
          registered_by?: string
          reviewer_id?: string
        }
        Relationships: []
      }
      reading_production_artifact: {
        Row: {
          html: string
          output_hash: string
          published_at: string
          snapshot_id: string
        }
        ComputedFields: never
        Insert: {
          html: string
          output_hash: string
          published_at?: string
          snapshot_id: string
        }
        Update: {
          html?: string
          output_hash?: string
          published_at?: string
          snapshot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_production_artifact_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: true
            referencedRelation: "reading_production_snapshot"
            referencedColumns: ["snapshot_id"]
          },
        ]
      }
      reading_production_group: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_evidence_hash: string | null
          approved_output_hash: string | null
          approved_snapshot_id: string | null
          evidence_document: NonNullable<Json>
          group_document: NonNullable<Json>
          group_id: string
          group_revision: number
          produced_by_agent: string | null
          registered_at: string
          registered_by: string
          sections: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_evidence_hash?: string | null
          approved_output_hash?: string | null
          approved_snapshot_id?: string | null
          evidence_document: NonNullable<Json>
          group_document: NonNullable<Json>
          group_id: string
          group_revision: number
          produced_by_agent?: string | null
          registered_at?: string
          registered_by: string
          sections: NonNullable<Json>
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_evidence_hash?: string | null
          approved_output_hash?: string | null
          approved_snapshot_id?: string | null
          evidence_document?: NonNullable<Json>
          group_document?: NonNullable<Json>
          group_id?: string
          group_revision?: number
          produced_by_agent?: string | null
          registered_at?: string
          registered_by?: string
          sections?: NonNullable<Json>
        }
        Relationships: []
      }
      reading_production_snapshot: {
        Row: {
          captured_at: string
          evidence: NonNullable<Json>
          evidence_hash: string
          expires_at: string
          finalized_at: string | null
          group_id: string
          group_revision: number
          output_hash: string | null
          snapshot_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          evidence: NonNullable<Json>
          evidence_hash: string
          expires_at: string
          finalized_at?: string | null
          group_id: string
          group_revision: number
          output_hash?: string | null
          snapshot_id?: string
        }
        Update: {
          captured_at?: string
          evidence?: NonNullable<Json>
          evidence_hash?: string
          expires_at?: string
          finalized_at?: string | null
          group_id?: string
          group_revision?: number
          output_hash?: string | null
          snapshot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_production_snapshot_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "reading_production_group"
            referencedColumns: ["group_id"]
          },
        ]
      }
      reading_production_volume: {
        Row: {
          orders: NonNullable<Json>
          registered_at: string
          registered_by: string
          sections: NonNullable<Json>
          volume_hash: string
          volume_id: string
          volume_revision: number
        }
        ComputedFields: never
        Insert: {
          orders: NonNullable<Json>
          registered_at?: string
          registered_by: string
          sections: NonNullable<Json>
          volume_hash: string
          volume_id: string
          volume_revision: number
        }
        Update: {
          orders?: NonNullable<Json>
          registered_at?: string
          registered_by?: string
          sections?: NonNullable<Json>
          volume_hash?: string
          volume_id?: string
          volume_revision?: number
        }
        Relationships: []
      }
      reading_promotion_approval: {
        Row: {
          approved_at: string
          approved_by: string
          article_id: string
          benchmark_snapshot_hash: string
          certificate_hash: string
          consumed_at: string | null
          eligibility_hash: string
          evidence_hash: string
          expires_at: string
          order_hash: string
          order_id: string
          order_revision: number
          rationale: string
          request_hash: string
          request_id: string
          request_payload: NonNullable<Json>
          trust_policy_hash: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by: string
          article_id: string
          benchmark_snapshot_hash: string
          certificate_hash: string
          consumed_at?: string | null
          eligibility_hash: string
          evidence_hash: string
          expires_at?: string
          order_hash: string
          order_id: string
          order_revision: number
          rationale: string
          request_hash: string
          request_id: string
          request_payload: NonNullable<Json>
          trust_policy_hash: string
        }
        Update: {
          approved_at?: string
          approved_by?: string
          article_id?: string
          benchmark_snapshot_hash?: string
          certificate_hash?: string
          consumed_at?: string | null
          eligibility_hash?: string
          evidence_hash?: string
          expires_at?: string
          order_hash?: string
          order_id?: string
          order_revision?: number
          rationale?: string
          request_hash?: string
          request_id?: string
          request_payload?: NonNullable<Json>
          trust_policy_hash?: string
        }
        Relationships: []
      }
      reading_promotion_audit: {
        Row: {
          article_id: string
          benchmark_snapshot_hash: string
          benchmark_version: string
          certificate_hash: string
          eligibility_hash: string
          evidence_hash: string
          order_hash: string
          order_id: string
          order_revision: number
          promoted_at: string
          request_hash: string
          request_id: string
          request_payload: NonNullable<Json>
          requested_by: string
          result_status: string
          source_id: string
          trust_policy_hash: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          benchmark_snapshot_hash: string
          benchmark_version: string
          certificate_hash: string
          eligibility_hash: string
          evidence_hash: string
          order_hash: string
          order_id: string
          order_revision: number
          promoted_at?: string
          request_hash: string
          request_id: string
          request_payload: NonNullable<Json>
          requested_by: string
          result_status?: string
          source_id: string
          trust_policy_hash: string
        }
        Update: {
          article_id?: string
          benchmark_snapshot_hash?: string
          benchmark_version?: string
          certificate_hash?: string
          eligibility_hash?: string
          evidence_hash?: string
          order_hash?: string
          order_id?: string
          order_revision?: number
          promoted_at?: string
          request_hash?: string
          request_id?: string
          request_payload?: NonNullable<Json>
          requested_by?: string
          result_status?: string
          source_id?: string
          trust_policy_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_promotion_audit_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "reading_promotion_audit_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_promotion_audit_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "reading_promotion_audit_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_promotion_authority: {
        Row: {
          benchmark_snapshot_hash: string
          benchmark_version: string
          generation: number
          previous_benchmark_snapshot_hashes: string[]
          previous_trust_policy_hashes: string[]
          registered_at: string
          registered_by: string
          revoked_certificate_hashes: string[]
          revoked_eligibility_hashes: string[]
          singleton: boolean
          trust_policy_hash: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          benchmark_snapshot_hash: string
          benchmark_version: string
          generation: number
          previous_benchmark_snapshot_hashes?: string[]
          previous_trust_policy_hashes?: string[]
          registered_at?: string
          registered_by: string
          revoked_certificate_hashes?: string[]
          revoked_eligibility_hashes?: string[]
          singleton?: boolean
          trust_policy_hash: string
          valid_until: string
        }
        Update: {
          benchmark_snapshot_hash?: string
          benchmark_version?: string
          generation?: number
          previous_benchmark_snapshot_hashes?: string[]
          previous_trust_policy_hashes?: string[]
          registered_at?: string
          registered_by?: string
          revoked_certificate_hashes?: string[]
          revoked_eligibility_hashes?: string[]
          singleton?: boolean
          trust_policy_hash?: string
          valid_until?: string
        }
        Relationships: []
      }
      reading_promotion_permit: {
        Row: {
          article_id: string
          created_at: string
          request_id: string
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          request_id: string
          transaction_id: number
        }
        Update: {
          article_id?: string
          created_at?: string
          request_id?: string
          transaction_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "reading_promotion_permit_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "reading_promotion_audit"
            referencedColumns: ["request_id"]
          },
        ]
      }
      reading_sessions: {
        Row: {
          completed_at: string | null
          created_at: string
          end_paragraph_idx: number
          estimated_minutes: number | null
          id: string
          session_idx: number
          start_paragraph_idx: number
          started_at: string | null
          status: string
          text_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          end_paragraph_idx: number
          estimated_minutes?: number | null
          id?: string
          session_idx: number
          start_paragraph_idx: number
          started_at?: string | null
          status?: string
          text_id: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          end_paragraph_idx?: number
          estimated_minutes?: number | null
          id?: string
          session_idx?: number
          start_paragraph_idx?: number
          started_at?: string | null
          status?: string
          text_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_sessions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_sessions_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      scores: {
        Row: {
          accuracy: number | null
          content_chapter: number | null
          content_id: string | null
          content_type: string | null
          correct_count: number | null
          created_at: string | null
          duration_seconds: number | null
          id: string
          is_record: boolean | null
          metadata: Json | null
          module: Database["public"]["Enums"]["module_id"]
          score: number
          text_id: string | null
          total_questions: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy?: number | null
          content_chapter?: number | null
          content_id?: string | null
          content_type?: string | null
          correct_count?: number | null
          created_at?: string | null
          duration_seconds?: number | null
          id?: string
          is_record?: boolean | null
          metadata?: Json | null
          module: Database["public"]["Enums"]["module_id"]
          score: number
          text_id?: string | null
          total_questions?: number | null
          user_id: string
        }
        Update: {
          accuracy?: number | null
          content_chapter?: number | null
          content_id?: string | null
          content_type?: string | null
          correct_count?: number | null
          created_at?: string | null
          duration_seconds?: number | null
          id?: string
          is_record?: boolean | null
          metadata?: Json | null
          module?: Database["public"]["Enums"]["module_id"]
          score?: number
          text_id?: string | null
          total_questions?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scores_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scores_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_dictionary: {
        Row: {
          antonyms: string[] | null
          archived: boolean
          archived_at: string | null
          archived_reason: string | null
          audio_url: string | null
          audio_url_uk: string | null
          audio_url_us: string | null
          base_word: string | null
          cefr_confidence: number | null
          cefr_level: string | null
          cefrj_domain_tags: string[] | null
          cefrj_wordlist_band: string | null
          classified_by: string | null
          claude_classified_at: string | null
          claude_reasoning: string | null
          collocations: string[] | null
          created_at: string | null
          derivation_suffix: string | null
          derived_forms: string[] | null
          domain_levels: Json | null
          domain_levels_rule_v1: Json | null
          example_en: string | null
          example_ko: string | null
          field_provenance: NonNullable<Json>
          frequency_band: string | null
          frequency_rank: number | null
          frequency_sources: Json | null
          homophones: string[] | null
          image_url: string | null
          inflected_forms: string[] | null
          inflections: Json | null
          ipa: string | null
          ipa_uk: string | null
          ipa_us: string | null
          korean_learner_note: string | null
          last_quality_audit_at: string | null
          lemma_band: string | null
          list_tags: string[]
          meaning_ko: string | null
          meanings_ko: Json | null
          mnemonic_ko: string | null
          ngsl_sfi: number | null
          pos: string
          pos_set: string[]
          primary_pos: string | null
          register: string | null
          related_terms: string[] | null
          rhyme_key: string | null
          senses: NonNullable<Json>
          skill_level: number | null
          skill_level_rule_v1: number | null
          skill_type: string | null
          source: string
          spelling_variants: string[] | null
          synonyms: string[] | null
          track_levels: Json | null
          track_levels_rule_v1: Json | null
          updated_at: string | null
          v_level: number | null
          v_level_rule_v1: number | null
          variant_of: string | null
          verified: boolean | null
          vrl_calculated_at: string | null
          word: string
          word_register: string | null
        }
        ComputedFields: never
        Insert: {
          antonyms?: string[] | null
          archived?: boolean
          archived_at?: string | null
          archived_reason?: string | null
          audio_url?: string | null
          audio_url_uk?: string | null
          audio_url_us?: string | null
          base_word?: string | null
          cefr_confidence?: number | null
          cefr_level?: string | null
          cefrj_domain_tags?: string[] | null
          cefrj_wordlist_band?: string | null
          classified_by?: string | null
          claude_classified_at?: string | null
          claude_reasoning?: string | null
          collocations?: string[] | null
          created_at?: string | null
          derivation_suffix?: string | null
          derived_forms?: string[] | null
          domain_levels?: Json | null
          domain_levels_rule_v1?: Json | null
          example_en?: string | null
          example_ko?: string | null
          field_provenance?: NonNullable<Json>
          frequency_band?: string | null
          frequency_rank?: number | null
          frequency_sources?: Json | null
          homophones?: string[] | null
          image_url?: string | null
          inflected_forms?: string[] | null
          inflections?: Json | null
          ipa?: string | null
          ipa_uk?: string | null
          ipa_us?: string | null
          korean_learner_note?: string | null
          last_quality_audit_at?: string | null
          lemma_band?: string | null
          list_tags?: string[]
          meaning_ko?: string | null
          meanings_ko?: Json | null
          mnemonic_ko?: string | null
          ngsl_sfi?: number | null
          pos: string
          pos_set?: string[]
          primary_pos?: string | null
          register?: string | null
          related_terms?: string[] | null
          rhyme_key?: string | null
          senses?: NonNullable<Json>
          skill_level?: number | null
          skill_level_rule_v1?: number | null
          skill_type?: string | null
          source?: string
          spelling_variants?: string[] | null
          synonyms?: string[] | null
          track_levels?: Json | null
          track_levels_rule_v1?: Json | null
          updated_at?: string | null
          v_level?: number | null
          v_level_rule_v1?: number | null
          variant_of?: string | null
          verified?: boolean | null
          vrl_calculated_at?: string | null
          word: string
          word_register?: string | null
        }
        Update: {
          antonyms?: string[] | null
          archived?: boolean
          archived_at?: string | null
          archived_reason?: string | null
          audio_url?: string | null
          audio_url_uk?: string | null
          audio_url_us?: string | null
          base_word?: string | null
          cefr_confidence?: number | null
          cefr_level?: string | null
          cefrj_domain_tags?: string[] | null
          cefrj_wordlist_band?: string | null
          classified_by?: string | null
          claude_classified_at?: string | null
          claude_reasoning?: string | null
          collocations?: string[] | null
          created_at?: string | null
          derivation_suffix?: string | null
          derived_forms?: string[] | null
          domain_levels?: Json | null
          domain_levels_rule_v1?: Json | null
          example_en?: string | null
          example_ko?: string | null
          field_provenance?: NonNullable<Json>
          frequency_band?: string | null
          frequency_rank?: number | null
          frequency_sources?: Json | null
          homophones?: string[] | null
          image_url?: string | null
          inflected_forms?: string[] | null
          inflections?: Json | null
          ipa?: string | null
          ipa_uk?: string | null
          ipa_us?: string | null
          korean_learner_note?: string | null
          last_quality_audit_at?: string | null
          lemma_band?: string | null
          list_tags?: string[]
          meaning_ko?: string | null
          meanings_ko?: Json | null
          mnemonic_ko?: string | null
          ngsl_sfi?: number | null
          pos?: string
          pos_set?: string[]
          primary_pos?: string | null
          register?: string | null
          related_terms?: string[] | null
          rhyme_key?: string | null
          senses?: NonNullable<Json>
          skill_level?: number | null
          skill_level_rule_v1?: number | null
          skill_type?: string | null
          source?: string
          spelling_variants?: string[] | null
          synonyms?: string[] | null
          track_levels?: Json | null
          track_levels_rule_v1?: Json | null
          updated_at?: string | null
          v_level?: number | null
          v_level_rule_v1?: number | null
          variant_of?: string | null
          verified?: boolean | null
          vrl_calculated_at?: string | null
          word?: string
          word_register?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shared_dictionary_base_word_fkey"
            columns: ["base_word"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
      shared_word_sets: {
        Row: {
          additional_category_ids: string[]
          auto_curated: boolean
          brand_fingerprint: string | null
          category: string
          category_id: string | null
          cefr_level: string | null
          cover_emoji: string | null
          cover_image_meta: Json | null
          cover_image_url: string | null
          created_at: string | null
          curation_query: Json | null
          description: string | null
          id: string
          is_published: boolean | null
          ladder_step: number | null
          parent_version_id: string | null
          regenerated_at: string | null
          slug: string
          sort_order: number | null
          source_attributions: Json | null
          source_run_id: number | null
          subcategory: string | null
          subscriber_count: number
          title: string
          version: number
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          additional_category_ids?: string[]
          auto_curated?: boolean
          brand_fingerprint?: string | null
          category: string
          category_id?: string | null
          cefr_level?: string | null
          cover_emoji?: string | null
          cover_image_meta?: Json | null
          cover_image_url?: string | null
          created_at?: string | null
          curation_query?: Json | null
          description?: string | null
          id?: string
          is_published?: boolean | null
          ladder_step?: number | null
          parent_version_id?: string | null
          regenerated_at?: string | null
          slug: string
          sort_order?: number | null
          source_attributions?: Json | null
          source_run_id?: number | null
          subcategory?: string | null
          subscriber_count?: number
          title: string
          version?: number
          word_count?: number | null
        }
        Update: {
          additional_category_ids?: string[]
          auto_curated?: boolean
          brand_fingerprint?: string | null
          category?: string
          category_id?: string | null
          cefr_level?: string | null
          cover_emoji?: string | null
          cover_image_meta?: Json | null
          cover_image_url?: string | null
          created_at?: string | null
          curation_query?: Json | null
          description?: string | null
          id?: string
          is_published?: boolean | null
          ladder_step?: number | null
          parent_version_id?: string | null
          regenerated_at?: string | null
          slug?: string
          sort_order?: number | null
          source_attributions?: Json | null
          source_run_id?: number | null
          subcategory?: string | null
          subscriber_count?: number
          title?: string
          version?: number
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shared_word_sets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "dictionary_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_word_sets_parent_version_id_fkey"
            columns: ["parent_version_id"]
            isOneToOne: false
            referencedRelation: "shared_word_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_word_sets_source_run_id_fkey"
            columns: ["source_run_id"]
            isOneToOne: false
            referencedRelation: "vocab_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_words: {
        Row: {
          antonyms: string[] | null
          cefr_level: string | null
          chapter: number | null
          collocations: string[] | null
          confidence: number | null
          created_at: string | null
          definitions_en_full: Json | null
          definitions_ko_full: Json | null
          example_en: string | null
          examples_full: Json | null
          id: string
          ipa: string | null
          korean_learner_note: string | null
          lemma: string | null
          lexicon_id: string | null
          library_book_vocabulary_id: string | null
          meaning_ko: string
          part_of_speech: string | null
          pronunciation: string | null
          set_id: string
          sort_order: number | null
          source_queue_id: number | null
          source_run_id: number | null
          source_sentence: string | null
          synonyms: string[] | null
          v_level: number | null
          word: string
        }
        ComputedFields: never
        Insert: {
          antonyms?: string[] | null
          cefr_level?: string | null
          chapter?: number | null
          collocations?: string[] | null
          confidence?: number | null
          created_at?: string | null
          definitions_en_full?: Json | null
          definitions_ko_full?: Json | null
          example_en?: string | null
          examples_full?: Json | null
          id?: string
          ipa?: string | null
          korean_learner_note?: string | null
          lemma?: string | null
          lexicon_id?: string | null
          library_book_vocabulary_id?: string | null
          meaning_ko: string
          part_of_speech?: string | null
          pronunciation?: string | null
          set_id: string
          sort_order?: number | null
          source_queue_id?: number | null
          source_run_id?: number | null
          source_sentence?: string | null
          synonyms?: string[] | null
          v_level?: number | null
          word: string
        }
        Update: {
          antonyms?: string[] | null
          cefr_level?: string | null
          chapter?: number | null
          collocations?: string[] | null
          confidence?: number | null
          created_at?: string | null
          definitions_en_full?: Json | null
          definitions_ko_full?: Json | null
          example_en?: string | null
          examples_full?: Json | null
          id?: string
          ipa?: string | null
          korean_learner_note?: string | null
          lemma?: string | null
          lexicon_id?: string | null
          library_book_vocabulary_id?: string | null
          meaning_ko?: string
          part_of_speech?: string | null
          pronunciation?: string | null
          set_id?: string
          sort_order?: number | null
          source_queue_id?: number | null
          source_run_id?: number | null
          source_sentence?: string | null
          synonyms?: string[] | null
          v_level?: number | null
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_words_lemma_fkey"
            columns: ["lemma"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
          {
            foreignKeyName: "shared_words_library_book_vocabulary_id_fkey"
            columns: ["library_book_vocabulary_id"]
            isOneToOne: false
            referencedRelation: "library_book_vocabularies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_words_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "shared_word_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_words_source_queue_id_fkey"
            columns: ["source_queue_id"]
            isOneToOne: false
            referencedRelation: "vocab_enrichment_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_words_source_run_id_fkey"
            columns: ["source_run_id"]
            isOneToOne: false
            referencedRelation: "vocab_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      source_demand_plan: {
        Row: {
          books: number | null
          demand_id: string
          evidence: string | null
          items_per_book: number | null
          note: string | null
          passages_per_book: number | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          books?: number | null
          demand_id: string
          evidence?: string | null
          items_per_book?: number | null
          note?: string | null
          passages_per_book?: number | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          books?: number | null
          demand_id?: string
          evidence?: string | null
          items_per_book?: number | null
          note?: string | null
          passages_per_book?: number | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      source_ledger: {
        Row: {
          article_id: string
          chunk_id: string
          content_sha256: string
          created_at: string
          decision: string
          exclude_reason: string | null
          id: string
          judged_at: string
          model: string | null
          near_content_fingerprint: NonNullable<Json>
          representative_article_id: string | null
          result_sha256: string
          rubric_version: string
          run_id: string
          sent_content_sha256: string
          sent_mode: string
          source_note: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          chunk_id: string
          content_sha256: string
          created_at?: string
          decision: string
          exclude_reason?: string | null
          id?: string
          judged_at: string
          model?: string | null
          near_content_fingerprint: NonNullable<Json>
          representative_article_id?: string | null
          result_sha256: string
          rubric_version: string
          run_id: string
          sent_content_sha256: string
          sent_mode: string
          source_note: string
        }
        Update: {
          article_id?: string
          chunk_id?: string
          content_sha256?: string
          created_at?: string
          decision?: string
          exclude_reason?: string | null
          id?: string
          judged_at?: string
          model?: string | null
          near_content_fingerprint?: NonNullable<Json>
          representative_article_id?: string | null
          result_sha256?: string
          rubric_version?: string
          run_id?: string
          sent_content_sha256?: string
          sent_mode?: string
          source_note?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_ledger_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "source_ledger_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_ledger_representative_article_id_fkey"
            columns: ["representative_article_id"]
            isOneToOne: false
            referencedRelation: "csat_source_operations"
            referencedColumns: ["article_id"]
          },
          {
            foreignKeyName: "source_ledger_representative_article_id_fkey"
            columns: ["representative_article_id"]
            isOneToOne: false
            referencedRelation: "library_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      source_ledger_span: {
        Row: {
          adapt_notes_ko: string | null
          benchmark_position: NonNullable<Json>
          computed: NonNullable<Json>
          confidence: string
          deep: Json | null
          domain: string
          edit_need: string
          factual_check: NonNullable<Json>
          flags: string[]
          genre: string
          id: string
          item_types: NonNullable<Json>
          keywords_en: string[]
          ledger_id: string
          level: string
          level_parts: NonNullable<Json>
          mean_sentence_words: number
          mean_v: number | null
          memo_ko: string
          minhash: number[]
          p75_v: number | null
          para_from: number
          para_to: number
          passage: boolean
          quality: number
          self_contained: string
          sentence_count: number
          sentence_from: string
          sentence_ids: string[]
          sentence_to: string
          span_content_sha256: string
          span_index: number
          structure: string
          textbook_use: string[]
          thesis_en: string | null
          thesis_ko: string | null
          topic_ko: string
          v6_plus_share: number | null
          word_count: number
        }
        ComputedFields: never
        Insert: {
          adapt_notes_ko?: string | null
          benchmark_position: NonNullable<Json>
          computed: NonNullable<Json>
          confidence: string
          deep?: Json | null
          domain: string
          edit_need: string
          factual_check?: NonNullable<Json>
          flags?: string[]
          genre: string
          id?: string
          item_types: NonNullable<Json>
          keywords_en: string[]
          ledger_id: string
          level: string
          level_parts: NonNullable<Json>
          mean_sentence_words: number
          mean_v?: number | null
          memo_ko: string
          minhash: number[]
          p75_v?: number | null
          para_from: number
          para_to: number
          passage: boolean
          quality: number
          self_contained: string
          sentence_count: number
          sentence_from: string
          sentence_ids: string[]
          sentence_to: string
          span_content_sha256: string
          span_index: number
          structure: string
          textbook_use: string[]
          thesis_en?: string | null
          thesis_ko?: string | null
          topic_ko: string
          v6_plus_share?: number | null
          word_count: number
        }
        Update: {
          adapt_notes_ko?: string | null
          benchmark_position?: NonNullable<Json>
          computed?: NonNullable<Json>
          confidence?: string
          deep?: Json | null
          domain?: string
          edit_need?: string
          factual_check?: NonNullable<Json>
          flags?: string[]
          genre?: string
          id?: string
          item_types?: NonNullable<Json>
          keywords_en?: string[]
          ledger_id?: string
          level?: string
          level_parts?: NonNullable<Json>
          mean_sentence_words?: number
          mean_v?: number | null
          memo_ko?: string
          minhash?: number[]
          p75_v?: number | null
          para_from?: number
          para_to?: number
          passage?: boolean
          quality?: number
          self_contained?: string
          sentence_count?: number
          sentence_from?: string
          sentence_ids?: string[]
          sentence_to?: string
          span_content_sha256?: string
          span_index?: number
          structure?: string
          textbook_use?: string[]
          thesis_en?: string | null
          thesis_ko?: string | null
          topic_ko?: string
          v6_plus_share?: number | null
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "source_ledger_span_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "source_ledger"
            referencedColumns: ["id"]
          },
        ]
      }
      source_ledger_span_band: {
        Row: {
          as_type: string | null
          band_distance: number | null
          band_fit: string
          below_est: string | null
          created_at: string
          exam_band: string
          id: string
          judge_detail: NonNullable<Json>
          judge_model: string
          judged_at: string
          numeric_band: string | null
          position: string | null
          ruler_version: string
          span_content_sha256: string
          span_id: string
        }
        ComputedFields: never
        Insert: {
          as_type?: string | null
          band_distance?: number | null
          band_fit: string
          below_est?: string | null
          created_at?: string
          exam_band: string
          id?: string
          judge_detail: NonNullable<Json>
          judge_model: string
          judged_at: string
          numeric_band?: string | null
          position?: string | null
          ruler_version: string
          span_content_sha256: string
          span_id: string
        }
        Update: {
          as_type?: string | null
          band_distance?: number | null
          band_fit?: string
          below_est?: string | null
          created_at?: string
          exam_band?: string
          id?: string
          judge_detail?: NonNullable<Json>
          judge_model?: string
          judged_at?: string
          numeric_band?: string | null
          position?: string | null
          ruler_version?: string
          span_content_sha256?: string
          span_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_ledger_span_band_span_id_fkey"
            columns: ["span_id"]
            isOneToOne: false
            referencedRelation: "source_ledger_span"
            referencedColumns: ["id"]
          },
        ]
      }
      source_lesson_reflection: {
        Row: {
          artifact_revision: string
          attempt_id: string
          body: NonNullable<Json>
          body_hash: string
          delivery_id: string
          evidence: boolean
          id: string
          lesson_id: string
          lesson_sha256: string
          mutation_id: string
          non_evidence_reason: string
          order_id: string
          received_at: string
          result: NonNullable<Json>
          source_content_sha256: string
          source_id: string
          step: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          artifact_revision: string
          attempt_id: string
          body: NonNullable<Json>
          body_hash: string
          delivery_id: string
          evidence?: boolean
          id?: string
          lesson_id: string
          lesson_sha256: string
          mutation_id: string
          non_evidence_reason?: string
          order_id: string
          received_at?: string
          result: NonNullable<Json>
          source_content_sha256: string
          source_id: string
          step: string
          user_id: string
          workspace_id: string
        }
        Update: {
          artifact_revision?: string
          attempt_id?: string
          body?: NonNullable<Json>
          body_hash?: string
          delivery_id?: string
          evidence?: boolean
          id?: string
          lesson_id?: string
          lesson_sha256?: string
          mutation_id?: string
          non_evidence_reason?: string
          order_id?: string
          received_at?: string
          result?: NonNullable<Json>
          source_content_sha256?: string
          source_id?: string
          step?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_lesson_reflection_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "factory_dcp_attempt"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_lesson_reflection_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_delivery"
            referencedColumns: ["id"]
          },
        ]
      }
      source_seed_card: {
        Row: {
          closeness: number
          created_at: string
          field: string | null
          id: string
          key_terms: string[]
          mode: string | null
          origin_ref: string
          picked_by: string | null
          register: string | null
          rights_bundle: string
          source_url: string | null
          thesis_skeleton: NonNullable<Json>
          topic: string
        }
        ComputedFields: never
        Insert: {
          closeness: number
          created_at?: string
          field?: string | null
          id?: string
          key_terms: string[]
          mode?: string | null
          origin_ref: string
          picked_by?: string | null
          register?: string | null
          rights_bundle: string
          source_url?: string | null
          thesis_skeleton: NonNullable<Json>
          topic: string
        }
        Update: {
          closeness?: number
          created_at?: string
          field?: string | null
          id?: string
          key_terms?: string[]
          mode?: string | null
          origin_ref?: string
          picked_by?: string | null
          register?: string | null
          rights_bundle?: string
          source_url?: string | null
          thesis_skeleton?: NonNullable<Json>
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_seed_card_origin_ref_fkey"
            columns: ["origin_ref"]
            isOneToOne: false
            referencedRelation: "source_seed_origin"
            referencedColumns: ["id"]
          },
        ]
      }
      source_seed_origin: {
        Row: {
          audience_level: string | null
          authors: string[]
          basis: string | null
          closeness: number
          closeness_tier: number | null
          created_at: string
          field: string | null
          from_origin_id: string | null
          id: string
          picked_by: string | null
          public_scope: string
          publisher: string | null
          rights_bundle: string
          series: string | null
          source_kind: string | null
          source_url: string | null
          title: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          audience_level?: string | null
          authors?: string[]
          basis?: string | null
          closeness: number
          closeness_tier?: number | null
          created_at?: string
          field?: string | null
          from_origin_id?: string | null
          id?: string
          picked_by?: string | null
          public_scope: string
          publisher?: string | null
          rights_bundle: string
          series?: string | null
          source_kind?: string | null
          source_url?: string | null
          title: string
          year?: number | null
        }
        Update: {
          audience_level?: string | null
          authors?: string[]
          basis?: string | null
          closeness?: number
          closeness_tier?: number | null
          created_at?: string
          field?: string | null
          from_origin_id?: string | null
          id?: string
          picked_by?: string | null
          public_scope?: string
          publisher?: string | null
          rights_bundle?: string
          series?: string | null
          source_kind?: string | null
          source_url?: string | null
          title?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "source_seed_origin_from_origin_id_fkey"
            columns: ["from_origin_id"]
            isOneToOne: false
            referencedRelation: "knowledge_csat_origins"
            referencedColumns: ["passage_sha256"]
          },
        ]
      }
      source_slot_order: {
        Row: {
          band: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          progress: NonNullable<Json>
          result: Json | null
          source: string | null
          status: string
          stop_rule: NonNullable<Json>
          target_count: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          band: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          progress?: NonNullable<Json>
          result?: Json | null
          source?: string | null
          status?: string
          stop_rule?: NonNullable<Json>
          target_count: number
          type: string
          updated_at?: string
        }
        Update: {
          band?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          progress?: NonNullable<Json>
          result?: Json | null
          source?: string | null
          status?: string
          stop_rule?: NonNullable<Json>
          target_count?: number
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      source_slot_order_result: {
        Row: {
          cost_note: string | null
          elapsed: string | null
          id: string
          inserted: number
          note: string | null
          order_id: string
          passed: number
          recorded_at: string
          recorded_by: string | null
          reject_codes: NonNullable<Json>
          round: number
          route: string
        }
        ComputedFields: never
        Insert: {
          cost_note?: string | null
          elapsed?: string | null
          id?: string
          inserted: number
          note?: string | null
          order_id: string
          passed: number
          recorded_at?: string
          recorded_by?: string | null
          reject_codes?: NonNullable<Json>
          round?: number
          route: string
        }
        Update: {
          cost_note?: string | null
          elapsed?: string | null
          id?: string
          inserted?: number
          note?: string | null
          order_id?: string
          passed?: number
          recorded_at?: string
          recorded_by?: string | null
          reject_codes?: NonNullable<Json>
          round?: number
          route?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_slot_order_result_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "source_slot_order"
            referencedColumns: ["id"]
          },
        ]
      }
      source_slot_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      source_slot_spec: {
        Row: {
          audience_mix: Json | null
          authored_only: boolean
          band: string
          basis: string
          decade_mix: Json | null
          demand_source: string
          edit_rules_ref: string | null
          genre_mix: Json | null
          item_type: string
          length_window: Json | null
          source_kind_mix: Json | null
          status: string
          structure_req: string[]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience_mix?: Json | null
          authored_only?: boolean
          band: string
          basis: string
          decade_mix?: Json | null
          demand_source: string
          edit_rules_ref?: string | null
          genre_mix?: Json | null
          item_type: string
          length_window?: Json | null
          source_kind_mix?: Json | null
          status?: string
          structure_req?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience_mix?: Json | null
          authored_only?: boolean
          band?: string
          basis?: string
          decade_mix?: Json | null
          demand_source?: string
          edit_rules_ref?: string | null
          genre_mix?: Json | null
          item_type?: string
          length_window?: Json | null
          source_kind_mix?: Json | null
          status?: string
          structure_req?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      source_span_fit: {
        Row: {
          anchor_en: string | null
          created_at: string
          fits: string
          id: string
          judged_at: string
          reason_ko: string
          rubric: string
          run_id: string
          span_content_sha256: string
          span_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          anchor_en?: string | null
          created_at?: string
          fits: string
          id?: string
          judged_at?: string
          reason_ko: string
          rubric: string
          run_id: string
          span_content_sha256: string
          span_id: string
          type: string
        }
        Update: {
          anchor_en?: string | null
          created_at?: string
          fits?: string
          id?: string
          judged_at?: string
          reason_ko?: string
          rubric?: string
          run_id?: string
          span_content_sha256?: string
          span_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_span_fit_span_id_fkey"
            columns: ["span_id"]
            isOneToOne: false
            referencedRelation: "source_ledger_span"
            referencedColumns: ["id"]
          },
        ]
      }
      source_span_register: {
        Row: {
          judged_at: string
          reason_ko: string
          register: string
          run_id: string
          span_content_sha256: string
          span_id: string
        }
        ComputedFields: never
        Insert: {
          judged_at?: string
          reason_ko: string
          register: string
          run_id: string
          span_content_sha256: string
          span_id: string
        }
        Update: {
          judged_at?: string
          reason_ko?: string
          register?: string
          run_id?: string
          span_content_sha256?: string
          span_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_span_register_span_id_fkey"
            columns: ["span_id"]
            isOneToOne: true
            referencedRelation: "source_ledger_span"
            referencedColumns: ["id"]
          },
        ]
      }
      source_span_structure: {
        Row: {
          id: string
          item_type: string
          judged_at: string
          met: string[]
          missing: string[]
          reason_ko: string
          run_id: string
          span_content_sha256: string
          span_id: string
          unsure: string[]
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_type: string
          judged_at?: string
          met?: string[]
          missing?: string[]
          reason_ko: string
          run_id: string
          span_content_sha256: string
          span_id: string
          unsure?: string[]
        }
        Update: {
          id?: string
          item_type?: string
          judged_at?: string
          met?: string[]
          missing?: string[]
          reason_ko?: string
          run_id?: string
          span_content_sha256?: string
          span_id?: string
          unsure?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "source_span_structure_span_id_fkey"
            columns: ["span_id"]
            isOneToOne: false
            referencedRelation: "source_ledger_span"
            referencedColumns: ["id"]
          },
        ]
      }
      spelling_norm: {
        Row: {
          source: string | null
          standard: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          source?: string | null
          standard: string
          variant: string
        }
        Update: {
          source?: string | null
          standard?: string
          variant?: string
        }
        Relationships: []
      }
      st17_timetables: {
        Row: {
          created_at: string
          id: string
          name: string
          sel: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sel?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sel?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      study_plan_items: {
        Row: {
          chapters: number[]
          created_at: string
          id: string
          material_id: string
          material_type: string
          modules: string[]
          updated_at: string
          user_id: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          chapters?: number[]
          created_at?: string
          id?: string
          material_id: string
          material_type: string
          modules?: string[]
          updated_at?: string
          user_id: string
          weekdays?: number[]
        }
        Update: {
          chapters?: number[]
          created_at?: string
          id?: string
          material_id?: string
          material_type?: string
          modules?: string[]
          updated_at?: string
          user_id?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      supply_current_annotation: {
        Row: {
          annotation_hash: string
          annotation_ref: string
          artifact_ref: string
          artifact_revision: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          annotation_hash: string
          annotation_ref: string
          artifact_ref: string
          artifact_revision: string
          task_id: string
        }
        Update: {
          annotation_hash?: string
          annotation_ref?: string
          artifact_ref?: string
          artifact_revision?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supply_current_annotation_artifact_ref_fkey"
            columns: ["artifact_ref"]
            isOneToOne: false
            referencedRelation: "csat_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_current_annotation_artifact_ref_fkey"
            columns: ["artifact_ref"]
            isOneToOne: false
            referencedRelation: "csat_items_public"
            referencedColumns: ["id"]
          },
        ]
      }
      sw_comments: {
        Row: {
          created_at: string | null
          id: number
          nick: string
          txt: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: never
          nick?: string
          txt: string
        }
        Update: {
          created_at?: string | null
          id?: never
          nick?: string
          txt?: string
        }
        Relationships: []
      }
      sw_players: {
        Row: {
          nick: string
          pass_hash: string
          save: NonNullable<Json>
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          nick: string
          pass_hash: string
          save?: NonNullable<Json>
          updated_at?: string | null
        }
        Update: {
          nick?: string
          pass_hash?: string
          save?: NonNullable<Json>
          updated_at?: string | null
        }
        Relationships: []
      }
      textbook_shelf_stats_meta: {
        Row: {
          id: boolean
          refreshed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          refreshed_at?: string
        }
        Update: {
          id?: boolean
          refreshed_at?: string
        }
        Relationships: []
      }
      textbook_volume_renders: {
        Row: {
          articles_idle: number | null
          articles_with_items: number | null
          auto_passed: number
          auto_total: number
          band: number
          brand_fingerprint: string
          colophon: NonNullable<Json>
          distinct_volumes: number | null
          explained_batch: number
          explained_rule: number
          failed_checks: string[]
          first_rendered_at: string
          items: number
          out_path: string
          published_at: string | null
          render_count: number
          rendered_at: string
          school_band: string | null
          series: string
          status: string
          status_reason: string | null
          step: number | null
          type_mix_fit: number | null
          units: number
          volume_title: string
        }
        ComputedFields: never
        Insert: {
          articles_idle?: number | null
          articles_with_items?: number | null
          auto_passed: number
          auto_total: number
          band: number
          brand_fingerprint: string
          colophon: NonNullable<Json>
          distinct_volumes?: number | null
          explained_batch?: number
          explained_rule?: number
          failed_checks?: string[]
          first_rendered_at?: string
          items: number
          out_path: string
          published_at?: string | null
          render_count?: number
          rendered_at?: string
          school_band?: string | null
          series?: string
          status?: string
          status_reason?: string | null
          step?: number | null
          type_mix_fit?: number | null
          units: number
          volume_title: string
        }
        Update: {
          articles_idle?: number | null
          articles_with_items?: number | null
          auto_passed?: number
          auto_total?: number
          band?: number
          brand_fingerprint?: string
          colophon?: NonNullable<Json>
          distinct_volumes?: number | null
          explained_batch?: number
          explained_rule?: number
          failed_checks?: string[]
          first_rendered_at?: string
          items?: number
          out_path?: string
          published_at?: string | null
          render_count?: number
          rendered_at?: string
          school_band?: string | null
          series?: string
          status?: string
          status_reason?: string | null
          step?: number | null
          type_mix_fit?: number | null
          units?: number
          volume_title?: string
        }
        Relationships: []
      }
      texts: {
        Row: {
          author: string | null
          cefr_level: string | null
          chapter_idx: number | null
          chapter_title: string | null
          content: string | null
          cover_from: string | null
          cover_to: string | null
          created_at: string | null
          current_paragraph_idx: number | null
          id: string
          is_bookmarked: boolean | null
          last_opened: string | null
          library_book_id: string | null
          progress_percent: number | null
          source: Database["public"]["Enums"]["text_source"] | null
          source_file_path: string | null
          source_url: string | null
          status: string | null
          text_v_level: number | null
          text_vrl_score: number | null
          title: string
          translation: string | null
          updated_at: string | null
          user_book_group_id: string | null
          user_id: string
          vrl_calculated_at: string | null
          vrl_components: Json | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          cefr_level?: string | null
          chapter_idx?: number | null
          chapter_title?: string | null
          content?: string | null
          cover_from?: string | null
          cover_to?: string | null
          created_at?: string | null
          current_paragraph_idx?: number | null
          id?: string
          is_bookmarked?: boolean | null
          last_opened?: string | null
          library_book_id?: string | null
          progress_percent?: number | null
          source?: Database["public"]["Enums"]["text_source"] | null
          source_file_path?: string | null
          source_url?: string | null
          status?: string | null
          text_v_level?: number | null
          text_vrl_score?: number | null
          title: string
          translation?: string | null
          updated_at?: string | null
          user_book_group_id?: string | null
          user_id: string
          vrl_calculated_at?: string | null
          vrl_components?: Json | null
        }
        Update: {
          author?: string | null
          cefr_level?: string | null
          chapter_idx?: number | null
          chapter_title?: string | null
          content?: string | null
          cover_from?: string | null
          cover_to?: string | null
          created_at?: string | null
          current_paragraph_idx?: number | null
          id?: string
          is_bookmarked?: boolean | null
          last_opened?: string | null
          library_book_id?: string | null
          progress_percent?: number | null
          source?: Database["public"]["Enums"]["text_source"] | null
          source_file_path?: string | null
          source_url?: string | null
          status?: string | null
          text_v_level?: number | null
          text_vrl_score?: number | null
          title?: string
          translation?: string | null
          updated_at?: string | null
          user_book_group_id?: string | null
          user_id?: string
          vrl_calculated_at?: string | null
          vrl_components?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "texts_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_corpus_docs: {
        Row: {
          content_hash: string
          external_id: string
          gap_words: number
          harvested_at: string
          id: string
          published_at: string | null
          resolved_words: number
          running_words: number
          source_id: string
          speaker: string | null
          title: string | null
          truncated: number
          unique_words: number
          url: string
        }
        ComputedFields: never
        Insert: {
          content_hash: string
          external_id: string
          gap_words?: number
          harvested_at?: string
          id?: string
          published_at?: string | null
          resolved_words?: number
          running_words?: number
          source_id: string
          speaker?: string | null
          title?: string | null
          truncated?: number
          unique_words?: number
          url: string
        }
        Update: {
          content_hash?: string
          external_id?: string
          gap_words?: number
          harvested_at?: string
          id?: string
          published_at?: string | null
          resolved_words?: number
          running_words?: number
          source_id?: string
          speaker?: string | null
          title?: string | null
          truncated?: number
          unique_words?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_corpus_docs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "topic_corpus_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_corpus_queue: {
        Row: {
          attempts: number
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          external_id: string
          id: string
          last_error: string | null
          source_id: string
          status: string
          title: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          external_id: string
          id?: string
          last_error?: string | null
          source_id: string
          status?: string
          title?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          external_id?: string
          id?: string
          last_error?: string | null
          source_id?: string
          status?: string
          title?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_corpus_queue_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "topic_corpus_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_corpus_sources: {
        Row: {
          category_id: string | null
          created_at: string
          id: string
          is_active: boolean
          label_en: string
          label_ko: string
          license: string
          license_url: string | null
          provider: string
          sort_order: number
          text_reusable: boolean
          topic_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          id: string
          is_active?: boolean
          label_en: string
          label_ko: string
          license: string
          license_url?: string | null
          provider: string
          sort_order?: number
          text_reusable?: boolean
          topic_key: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          label_en?: string
          label_ko?: string
          license?: string
          license_url?: string | null
          provider?: string
          sort_order?: number
          text_reusable?: boolean
          topic_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_corpus_sources_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "dictionary_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_word_stats: {
        Row: {
          doc_freq: number
          first_seen_at: string
          last_seen_at: string
          source_id: string
          term_freq: number
          word: string
        }
        ComputedFields: never
        Insert: {
          doc_freq?: number
          first_seen_at?: string
          last_seen_at?: string
          source_id: string
          term_freq?: number
          word: string
        }
        Update: {
          doc_freq?: number
          first_seen_at?: string
          last_seen_at?: string
          source_id?: string
          term_freq?: number
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_word_stats_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "topic_corpus_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_word_stats_word_fkey"
            columns: ["word"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
      user_consents: {
        Row: {
          granted_at: string
          granted_by: string
          id: string
          item: string
          revoked_at: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by: string
          id?: string
          item: string
          revoked_at?: string | null
          user_id: string
          version: string
        }
        Update: {
          granted_at?: string
          granted_by?: string
          id?: string
          item?: string
          revoked_at?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      user_diagnostic_results: {
        Row: {
          confidence: number | null
          estimated_domain_levels: Json | null
          estimated_skill_levels: Json | null
          estimated_track_levels: Json | null
          estimated_v_level: number | null
          id: string
          responses: NonNullable<Json>
          taken_at: string | null
          test_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          estimated_domain_levels?: Json | null
          estimated_skill_levels?: Json | null
          estimated_track_levels?: Json | null
          estimated_v_level?: number | null
          id?: string
          responses: NonNullable<Json>
          taken_at?: string | null
          test_id: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          estimated_domain_levels?: Json | null
          estimated_skill_levels?: Json | null
          estimated_track_levels?: Json | null
          estimated_v_level?: number | null
          id?: string
          responses?: NonNullable<Json>
          taken_at?: string | null
          test_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_diagnostic_results_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "vrl_diagnostic_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      user_level_snapshots: {
        Row: {
          cefr_level: string | null
          diagnostic_result_id: string | null
          domain_levels: Json | null
          id: string
          learning_activity_score: number | null
          learning_goal: string | null
          previous_snapshot_id: string | null
          previous_v_level: number | null
          segment: string | null
          skill_levels: Json | null
          snapshot_meta: NonNullable<Json>
          snapshot_type: string
          taken_at: string
          taken_reason: string
          target_v_level: number | null
          target_v_level_meta: Json | null
          total_words_mastered: number | null
          total_words_seen: number | null
          track_levels: Json | null
          trigger_details: NonNullable<Json>
          triggered_by: string
          user_id: string
          v_level: number
          v_level_delta: number | null
          v_level_meta: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cefr_level?: string | null
          diagnostic_result_id?: string | null
          domain_levels?: Json | null
          id?: string
          learning_activity_score?: number | null
          learning_goal?: string | null
          previous_snapshot_id?: string | null
          previous_v_level?: number | null
          segment?: string | null
          skill_levels?: Json | null
          snapshot_meta?: NonNullable<Json>
          snapshot_type: string
          taken_at?: string
          taken_reason: string
          target_v_level?: number | null
          target_v_level_meta?: Json | null
          total_words_mastered?: number | null
          total_words_seen?: number | null
          track_levels?: Json | null
          trigger_details?: NonNullable<Json>
          triggered_by: string
          user_id: string
          v_level: number
          v_level_delta?: never
          v_level_meta: NonNullable<Json>
        }
        Update: {
          cefr_level?: string | null
          diagnostic_result_id?: string | null
          domain_levels?: Json | null
          id?: string
          learning_activity_score?: number | null
          learning_goal?: string | null
          previous_snapshot_id?: string | null
          previous_v_level?: number | null
          segment?: string | null
          skill_levels?: Json | null
          snapshot_meta?: NonNullable<Json>
          snapshot_type?: string
          taken_at?: string
          taken_reason?: string
          target_v_level?: number | null
          target_v_level_meta?: Json | null
          total_words_mastered?: number | null
          total_words_seen?: number | null
          track_levels?: Json | null
          trigger_details?: NonNullable<Json>
          triggered_by?: string
          user_id?: string
          v_level?: number
          v_level_delta?: never
          v_level_meta?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "user_level_snapshots_diagnostic_result_id_fkey"
            columns: ["diagnostic_result_id"]
            isOneToOne: false
            referencedRelation: "user_diagnostic_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_level_snapshots_previous_snapshot_id_fkey"
            columns: ["previous_snapshot_id"]
            isOneToOne: false
            referencedRelation: "user_level_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_level_snapshots_target_v_level_fkey"
            columns: ["target_v_level"]
            isOneToOne: false
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
          {
            foreignKeyName: "user_level_snapshots_v_level_fkey"
            columns: ["v_level"]
            isOneToOne: false
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
        ]
      }
      user_profiles: {
        Row: {
          audience_band: string | null
          avatar_url: string | null
          birth_year: number | null
          cefr_level: string | null
          created_at: string | null
          current_domain_levels: Json | null
          current_skill_levels: Json | null
          current_track_levels: Json | null
          current_v_level: number | null
          current_v_level_meta: Json | null
          daily_word_goal: number | null
          diagnostic_completed_at: string | null
          display_name: string | null
          last_active_at: string | null
          leaderboard_visibility: string
          learning_activity_score: number | null
          learning_goal: string | null
          locale: string | null
          next_level_review_due_at: string | null
          notify_email: boolean | null
          notify_push: boolean | null
          notify_streak_risk: boolean | null
          purposes: string[] | null
          role: string
          school_grade: string | null
          segment: string
          status: string
          target_track_levels: Json | null
          target_v_level: number | null
          target_v_level_meta: Json | null
          theme: string | null
          total_words_mastered: number | null
          total_words_seen: number | null
          tts_speed: number | null
          tts_voice: string | null
          updated_at: string | null
          user_id: string
          v_level_diagnosed_at: string | null
        }
        ComputedFields: never
        Insert: {
          audience_band?: string | null
          avatar_url?: string | null
          birth_year?: number | null
          cefr_level?: string | null
          created_at?: string | null
          current_domain_levels?: Json | null
          current_skill_levels?: Json | null
          current_track_levels?: Json | null
          current_v_level?: number | null
          current_v_level_meta?: Json | null
          daily_word_goal?: number | null
          diagnostic_completed_at?: string | null
          display_name?: string | null
          last_active_at?: string | null
          leaderboard_visibility?: string
          learning_activity_score?: number | null
          learning_goal?: string | null
          locale?: string | null
          next_level_review_due_at?: string | null
          notify_email?: boolean | null
          notify_push?: boolean | null
          notify_streak_risk?: boolean | null
          purposes?: string[] | null
          role?: string
          school_grade?: string | null
          segment?: string
          status?: string
          target_track_levels?: Json | null
          target_v_level?: number | null
          target_v_level_meta?: Json | null
          theme?: string | null
          total_words_mastered?: number | null
          total_words_seen?: number | null
          tts_speed?: number | null
          tts_voice?: string | null
          updated_at?: string | null
          user_id: string
          v_level_diagnosed_at?: string | null
        }
        Update: {
          audience_band?: string | null
          avatar_url?: string | null
          birth_year?: number | null
          cefr_level?: string | null
          created_at?: string | null
          current_domain_levels?: Json | null
          current_skill_levels?: Json | null
          current_track_levels?: Json | null
          current_v_level?: number | null
          current_v_level_meta?: Json | null
          daily_word_goal?: number | null
          diagnostic_completed_at?: string | null
          display_name?: string | null
          last_active_at?: string | null
          leaderboard_visibility?: string
          learning_activity_score?: number | null
          learning_goal?: string | null
          locale?: string | null
          next_level_review_due_at?: string | null
          notify_email?: boolean | null
          notify_push?: boolean | null
          notify_streak_risk?: boolean | null
          purposes?: string[] | null
          role?: string
          school_grade?: string | null
          segment?: string
          status?: string
          target_track_levels?: Json | null
          target_v_level?: number | null
          target_v_level_meta?: Json | null
          theme?: string | null
          total_words_mastered?: number | null
          total_words_seen?: number | null
          tts_speed?: number | null
          tts_voice?: string | null
          updated_at?: string | null
          user_id?: string
          v_level_diagnosed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_current_v_level_fk"
            columns: ["current_v_level"]
            isOneToOne: false
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
          {
            foreignKeyName: "user_profiles_target_v_level_fk"
            columns: ["target_v_level"]
            isOneToOne: false
            referencedRelation: "vocaflow_levels"
            referencedColumns: ["level"]
          },
        ]
      }
      user_stats: {
        Row: {
          current_streak: number | null
          fsrs_target_retention: number | null
          known_word_count: number
          last_studied_at: string | null
          longest_streak: number | null
          mastery_level: string | null
          total_words: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_streak?: number | null
          fsrs_target_retention?: number | null
          known_word_count?: number
          last_studied_at?: string | null
          longest_streak?: number | null
          mastery_level?: string | null
          total_words?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          current_streak?: number | null
          fsrs_target_retention?: number | null
          known_word_count?: number
          last_studied_at?: string | null
          longest_streak?: number | null
          mastery_level?: string | null
          total_words?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_textbook_selections: {
        Row: {
          selected_at: string
          series: string
          step: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          selected_at?: string
          series?: string
          step: number
          user_id: string
        }
        Update: {
          selected_at?: string
          series?: string
          step?: number
          user_id?: string
        }
        Relationships: []
      }
      user_word_set_subscriptions: {
        Row: {
          set_id: string
          source_book_id: string | null
          subscribed_at: string | null
          subscription_source: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          set_id: string
          source_book_id?: string | null
          subscribed_at?: string | null
          subscription_source?: string | null
          user_id: string
        }
        Update: {
          set_id?: string
          source_book_id?: string | null
          subscribed_at?: string | null
          subscription_source?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_word_set_subscriptions_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "shared_word_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_word_set_subscriptions_source_book_id_fkey"
            columns: ["source_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      video_domains: {
        Row: {
          allow_custom_target: boolean
          created_at: string
          default_formats: string[]
          description: string
          enabled: boolean
          id: string
          label: string
          sort: number
          target_kinds: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_custom_target?: boolean
          created_at?: string
          default_formats?: string[]
          description?: string
          enabled?: boolean
          id: string
          label: string
          sort?: number
          target_kinds?: string[]
          updated_at?: string
        }
        Update: {
          allow_custom_target?: boolean
          created_at?: string
          default_formats?: string[]
          description?: string
          enabled?: boolean
          id?: string
          label?: string
          sort?: number
          target_kinds?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      video_jobs: {
        Row: {
          bytes: number | null
          captions: boolean | null
          created_at: string
          error: string | null
          eval_at: string | null
          eval_axes: Json | null
          eval_fail: number | null
          eval_pass: number | null
          eval_unknown: number | null
          formats_rendered: number | null
          id: string
          kind: string
          note: string | null
          packaged_at: string | null
          published_at: string | null
          rendered_at: string | null
          scenes: number | null
          seconds: number | null
          stage: string
          stage_before_fail: string | null
          thumb: boolean | null
          updated_at: string
          video_id: string
          voice_clips: number | null
          voiced_at: string | null
        }
        ComputedFields: never
        Insert: {
          bytes?: number | null
          captions?: boolean | null
          created_at?: string
          error?: string | null
          eval_at?: string | null
          eval_axes?: Json | null
          eval_fail?: number | null
          eval_pass?: number | null
          eval_unknown?: number | null
          formats_rendered?: number | null
          id?: string
          kind: string
          note?: string | null
          packaged_at?: string | null
          published_at?: string | null
          rendered_at?: string | null
          scenes?: number | null
          seconds?: number | null
          stage?: string
          stage_before_fail?: string | null
          thumb?: boolean | null
          updated_at?: string
          video_id: string
          voice_clips?: number | null
          voiced_at?: string | null
        }
        Update: {
          bytes?: number | null
          captions?: boolean | null
          created_at?: string
          error?: string | null
          eval_at?: string | null
          eval_axes?: Json | null
          eval_fail?: number | null
          eval_pass?: number | null
          eval_unknown?: number | null
          formats_rendered?: number | null
          id?: string
          kind?: string
          note?: string | null
          packaged_at?: string | null
          published_at?: string | null
          rendered_at?: string | null
          scenes?: number | null
          seconds?: number | null
          stage?: string
          stage_before_fail?: string | null
          thumb?: boolean | null
          updated_at?: string
          video_id?: string
          voice_clips?: number | null
          voiced_at?: string | null
        }
        Relationships: []
      }
      video_request_evaluations: {
        Row: {
          id: string
          measured_at: string
          outcome: NonNullable<Json>
          request_id: string
          rev: number
          spec: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          measured_at?: string
          outcome?: NonNullable<Json>
          request_id: string
          rev: number
          spec?: NonNullable<Json>
        }
        Update: {
          id?: string
          measured_at?: string
          outcome?: NonNullable<Json>
          request_id?: string
          rev?: number
          spec?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "video_request_evaluations_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "video_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      video_request_reviews: {
        Row: {
          comment: string
          created_at: string
          decision: string
          id: string
          request_id: string
          rev: number
          reviewer: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string
          created_at?: string
          decision: string
          id?: string
          request_id: string
          rev: number
          reviewer?: string | null
        }
        Update: {
          comment?: string
          created_at?: string
          decision?: string
          id?: string
          request_id?: string
          rev?: number
          reviewer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_request_reviews_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "video_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      video_request_revisions: {
        Row: {
          author: string
          checks: NonNullable<Json>
          created_at: string
          design: NonNullable<Json>
          id: string
          plan: NonNullable<Json>
          request_id: string
          rev: number
        }
        ComputedFields: never
        Insert: {
          author?: string
          checks?: NonNullable<Json>
          created_at?: string
          design: NonNullable<Json>
          id?: string
          plan: NonNullable<Json>
          request_id: string
          rev: number
        }
        Update: {
          author?: string
          checks?: NonNullable<Json>
          created_at?: string
          design?: NonNullable<Json>
          id?: string
          plan?: NonNullable<Json>
          request_id?: string
          rev?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_request_revisions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "video_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      video_requests: {
        Row: {
          applied_at: string | null
          audience: string
          created_at: string
          created_by: string | null
          current_rev: number
          domain_id: string
          error: string | null
          formats: string[]
          id: string
          memo: string
          mode: string
          phase: string
          purpose: string
          target_key: string
          target_label: string
          updated_at: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          audience: string
          created_at?: string
          created_by?: string | null
          current_rev?: number
          domain_id: string
          error?: string | null
          formats?: string[]
          id?: string
          memo?: string
          mode?: string
          phase?: string
          purpose: string
          target_key: string
          target_label: string
          updated_at?: string
          video_id?: string | null
        }
        Update: {
          applied_at?: string | null
          audience?: string
          created_at?: string
          created_by?: string | null
          current_rev?: number
          domain_id?: string
          error?: string | null
          formats?: string[]
          id?: string
          memo?: string
          mode?: string
          phase?: string
          purpose?: string
          target_key?: string
          target_label?: string
          updated_at?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_requests_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "video_domains"
            referencedColumns: ["id"]
          },
        ]
      }
      video_retirements: {
        Row: {
          purged_at: string | null
          reason: string
          rerender_requested_at: string | null
          restored_at: string | null
          retired_at: string
          retired_by: string | null
          video_id: string
        }
        ComputedFields: never
        Insert: {
          purged_at?: string | null
          reason: string
          rerender_requested_at?: string | null
          restored_at?: string | null
          retired_at?: string
          retired_by?: string | null
          video_id: string
        }
        Update: {
          purged_at?: string | null
          reason?: string
          rerender_requested_at?: string | null
          restored_at?: string | null
          retired_at?: string
          retired_by?: string | null
          video_id?: string
        }
        Relationships: []
      }
      vocab_collections: {
        Row: {
          id: number
          notes: string | null
          published_at: string | null
          published_word_count: number
          run_id: number
          shared_word_set_id: string | null
          slug: string
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          notes?: string | null
          published_at?: string | null
          published_word_count: number
          run_id: number
          shared_word_set_id?: string | null
          slug: string
          title: string
          version?: number
        }
        Update: {
          id?: number
          notes?: string | null
          published_at?: string | null
          published_word_count?: number
          run_id?: number
          shared_word_set_id?: string | null
          slug?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "vocab_collections_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "vocab_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vocab_collections_shared_word_set_id_fkey"
            columns: ["shared_word_set_id"]
            isOneToOne: false
            referencedRelation: "shared_word_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      vocab_curation_decisions: {
        Row: {
          decided_at: string | null
          decided_by: string | null
          decision: string
          edited_payload: Json | null
          id: number
          note: string | null
          queue_id: number
        }
        ComputedFields: never
        Insert: {
          decided_at?: string | null
          decided_by?: string | null
          decision: string
          edited_payload?: Json | null
          id?: number
          note?: string | null
          queue_id: number
        }
        Update: {
          decided_at?: string | null
          decided_by?: string | null
          decision?: string
          edited_payload?: Json | null
          id?: number
          note?: string | null
          queue_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "vocab_curation_decisions_queue_id_fkey"
            columns: ["queue_id"]
            isOneToOne: false
            referencedRelation: "vocab_enrichment_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      vocab_dict_hits: {
        Row: {
          checked_at: string | null
          existing_payload: Json | null
          hit_level: string
          id: number
          lemma_normalized: string | null
          missing_fields: string[] | null
          seed_id: number
          source_table: string | null
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          existing_payload?: Json | null
          hit_level: string
          id?: number
          lemma_normalized?: string | null
          missing_fields?: string[] | null
          seed_id: number
          source_table?: string | null
        }
        Update: {
          checked_at?: string | null
          existing_payload?: Json | null
          hit_level?: string
          id?: number
          lemma_normalized?: string | null
          missing_fields?: string[] | null
          seed_id?: number
          source_table?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vocab_dict_hits_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "vocab_seed_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      vocab_enrichment_queue: {
        Row: {
          created_at: string | null
          enriched_at: string | null
          enriched_job_file: string | null
          enriched_payload: Json | null
          exported_at: string | null
          exported_job_file: string | null
          hit_level: string | null
          id: number
          last_error: string | null
          lemma_normalized: string | null
          missing_fields: string[] | null
          qa_flags: string[] | null
          retry_count: number | null
          seed_id: number
          status: Database["public"]["Enums"]["vcb_queue_status"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          enriched_at?: string | null
          enriched_job_file?: string | null
          enriched_payload?: Json | null
          exported_at?: string | null
          exported_job_file?: string | null
          hit_level?: string | null
          id?: number
          last_error?: string | null
          lemma_normalized?: string | null
          missing_fields?: string[] | null
          qa_flags?: string[] | null
          retry_count?: number | null
          seed_id: number
          status?: Database["public"]["Enums"]["vcb_queue_status"]
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          enriched_at?: string | null
          enriched_job_file?: string | null
          enriched_payload?: Json | null
          exported_at?: string | null
          exported_job_file?: string | null
          hit_level?: string | null
          id?: number
          last_error?: string | null
          lemma_normalized?: string | null
          missing_fields?: string[] | null
          qa_flags?: string[] | null
          retry_count?: number | null
          seed_id?: number
          status?: Database["public"]["Enums"]["vcb_queue_status"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vocab_enrichment_queue_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "vocab_seed_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      vocab_raw_texts: {
        Row: {
          content_bytes: number | null
          content_hash: string
          created_at: string | null
          external_ref: string | null
          id: number
          run_id: number
          source_id: number | null
        }
        ComputedFields: never
        Insert: {
          content_bytes?: number | null
          content_hash: string
          created_at?: string | null
          external_ref?: string | null
          id?: number
          run_id: number
          source_id?: number | null
        }
        Update: {
          content_bytes?: number | null
          content_hash?: string
          created_at?: string | null
          external_ref?: string | null
          id?: number
          run_id?: number
          source_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vocab_raw_texts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "vocab_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vocab_raw_texts_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "vocab_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      vocab_runs: {
        Row: {
          collection_slug: string
          collection_title: string
          config: NonNullable<Json>
          created_at: string | null
          created_by: string | null
          id: number
          status: Database["public"]["Enums"]["vcb_run_status"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          collection_slug: string
          collection_title: string
          config?: NonNullable<Json>
          created_at?: string | null
          created_by?: string | null
          id?: number
          status?: Database["public"]["Enums"]["vcb_run_status"]
          updated_at?: string | null
        }
        Update: {
          collection_slug?: string
          collection_title?: string
          config?: NonNullable<Json>
          created_at?: string | null
          created_by?: string | null
          id?: number
          status?: Database["public"]["Enums"]["vcb_run_status"]
          updated_at?: string | null
        }
        Relationships: []
      }
      vocab_seed_candidates: {
        Row: {
          context_samples: string[] | null
          created_at: string | null
          id: number
          lemma: string
          lemma_normalized: string | null
          normalized_freq: number | null
          pos: string
          rank_in_run: number | null
          raw_count: number
          run_id: number
          seed_origin: string
        }
        ComputedFields: never
        Insert: {
          context_samples?: string[] | null
          created_at?: string | null
          id?: number
          lemma: string
          lemma_normalized?: string | null
          normalized_freq?: number | null
          pos: string
          rank_in_run?: number | null
          raw_count: number
          run_id: number
          seed_origin?: string
        }
        Update: {
          context_samples?: string[] | null
          created_at?: string | null
          id?: number
          lemma?: string
          lemma_normalized?: string | null
          normalized_freq?: number | null
          pos?: string
          rank_in_run?: number | null
          raw_count?: number
          run_id?: number
          seed_origin?: string
        }
        Relationships: [
          {
            foreignKeyName: "vocab_seed_candidates_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "vocab_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      vocab_sources: {
        Row: {
          citation: string
          created_at: string | null
          id: number
          kind: string
          language: string | null
          license_tier: Database["public"]["Enums"]["vcb_license_tier"]
          notes: string | null
          slug: string
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          citation: string
          created_at?: string | null
          id?: number
          kind: string
          language?: string | null
          license_tier: Database["public"]["Enums"]["vcb_license_tier"]
          notes?: string | null
          slug: string
          title: string
          url?: string | null
        }
        Update: {
          citation?: string
          created_at?: string | null
          id?: number
          kind?: string
          language?: string | null
          license_tier?: Database["public"]["Enums"]["vcb_license_tier"]
          notes?: string | null
          slug?: string
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      vocabularies: {
        Row: {
          cefr_level: string | null
          created_at: string | null
          difficulty: number | null
          example_sentence: string | null
          extracted_pos: string | null
          extracted_surface: string | null
          id: string
          last_review_at: string | null
          lemma: string | null
          meaning: string
          module_history: string[] | null
          next_review_at: string | null
          origin: string | null
          pos: string | null
          pronunciation: string | null
          review_count: number | null
          shared_set_id: string | null
          stability: number | null
          text_id: string | null
          updated_at: string | null
          user_id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          cefr_level?: string | null
          created_at?: string | null
          difficulty?: number | null
          example_sentence?: string | null
          extracted_pos?: string | null
          extracted_surface?: string | null
          id?: string
          last_review_at?: string | null
          lemma?: string | null
          meaning: string
          module_history?: string[] | null
          next_review_at?: string | null
          origin?: string | null
          pos?: string | null
          pronunciation?: string | null
          review_count?: number | null
          shared_set_id?: string | null
          stability?: number | null
          text_id?: string | null
          updated_at?: string | null
          user_id: string
          word: string
        }
        Update: {
          cefr_level?: string | null
          created_at?: string | null
          difficulty?: number | null
          example_sentence?: string | null
          extracted_pos?: string | null
          extracted_surface?: string | null
          id?: string
          last_review_at?: string | null
          lemma?: string | null
          meaning?: string
          module_history?: string[] | null
          next_review_at?: string | null
          origin?: string | null
          pos?: string | null
          pronunciation?: string | null
          review_count?: number | null
          shared_set_id?: string | null
          stability?: number | null
          text_id?: string | null
          updated_at?: string | null
          user_id?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "vocabularies_lemma_fkey"
            columns: ["lemma"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
          {
            foreignKeyName: "vocabularies_shared_set_id_fkey"
            columns: ["shared_set_id"]
            isOneToOne: false
            referencedRelation: "shared_word_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vocabularies_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vocabularies_text_id_fkey"
            columns: ["text_id"]
            isOneToOne: false
            referencedRelation: "v_text_content"
            referencedColumns: ["id"]
          },
        ]
      }
      vocaflow_domains: {
        Row: {
          created_at: string | null
          data_source_keys: string[] | null
          description_ko: string | null
          display_order: number
          id: string
          name_ko: string
          total_words: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_source_keys?: string[] | null
          description_ko?: string | null
          display_order: number
          id: string
          name_ko: string
          total_words?: number | null
        }
        Update: {
          created_at?: string | null
          data_source_keys?: string[] | null
          description_ko?: string | null
          display_order?: number
          id?: string
          name_ko?: string
          total_words?: number | null
        }
        Relationships: []
      }
      vocaflow_levels: {
        Row: {
          age_range: string | null
          capability_name_ko: string | null
          cefr_max: string | null
          cefr_min: string | null
          classification_confidence: number | null
          classification_meta: Json | null
          classification_method: string | null
          classification_notes: string | null
          created_at: string | null
          cumulative_word_count: number | null
          description_ko: string | null
          dict_cumulative_count: number | null
          display_order: number
          english_name: string | null
          estimated_study_hours: number | null
          external_hints: Json | null
          korean_name: string
          korean_school: string | null
          kr_advanced_line: string | null
          kr_exam_line: string | null
          kr_public_line: string | null
          kr_reality_line: string | null
          last_classified_at: string | null
          level: number
          new_words_in_level: number | null
          test_score_hints: string | null
        }
        ComputedFields: never
        Insert: {
          age_range?: string | null
          capability_name_ko?: string | null
          cefr_max?: string | null
          cefr_min?: string | null
          classification_confidence?: number | null
          classification_meta?: Json | null
          classification_method?: string | null
          classification_notes?: string | null
          created_at?: string | null
          cumulative_word_count?: number | null
          description_ko?: string | null
          dict_cumulative_count?: number | null
          display_order: number
          english_name?: string | null
          estimated_study_hours?: number | null
          external_hints?: Json | null
          korean_name: string
          korean_school?: string | null
          kr_advanced_line?: string | null
          kr_exam_line?: string | null
          kr_public_line?: string | null
          kr_reality_line?: string | null
          last_classified_at?: string | null
          level: number
          new_words_in_level?: number | null
          test_score_hints?: string | null
        }
        Update: {
          age_range?: string | null
          capability_name_ko?: string | null
          cefr_max?: string | null
          cefr_min?: string | null
          classification_confidence?: number | null
          classification_meta?: Json | null
          classification_method?: string | null
          classification_notes?: string | null
          created_at?: string | null
          cumulative_word_count?: number | null
          description_ko?: string | null
          dict_cumulative_count?: number | null
          display_order?: number
          english_name?: string | null
          estimated_study_hours?: number | null
          external_hints?: Json | null
          korean_name?: string
          korean_school?: string | null
          kr_advanced_line?: string | null
          kr_exam_line?: string | null
          kr_public_line?: string | null
          kr_reality_line?: string | null
          last_classified_at?: string | null
          level?: number
          new_words_in_level?: number | null
          test_score_hints?: string | null
        }
        Relationships: []
      }
      vocaflow_skills: {
        Row: {
          created_at: string | null
          description_ko: string | null
          display_order: number
          id: string
          name_ko: string
          total_words: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description_ko?: string | null
          display_order: number
          id: string
          name_ko: string
          total_words?: number | null
        }
        Update: {
          created_at?: string | null
          description_ko?: string | null
          display_order?: number
          id?: string
          name_ko?: string
          total_words?: number | null
        }
        Relationships: []
      }
      vocaflow_tracks: {
        Row: {
          created_at: string | null
          data_source_keys: string[] | null
          description_ko: string | null
          display_hint: string | null
          display_order: number
          external_test_hints: string[] | null
          id: string
          level_score_mapping: Json | null
          name_en: string | null
          name_ko: string
          total_words: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_source_keys?: string[] | null
          description_ko?: string | null
          display_hint?: string | null
          display_order: number
          external_test_hints?: string[] | null
          id: string
          level_score_mapping?: Json | null
          name_en?: string | null
          name_ko: string
          total_words?: number | null
        }
        Update: {
          created_at?: string | null
          data_source_keys?: string[] | null
          description_ko?: string | null
          display_hint?: string | null
          display_order?: number
          external_test_hints?: string[] | null
          id?: string
          level_score_mapping?: Json | null
          name_en?: string | null
          name_ko?: string
          total_words?: number | null
        }
        Relationships: []
      }
      vrl_data_integrity_concerns: {
        Row: {
          concern_type: string
          detected_at: string | null
          detected_during: string | null
          id: number
          reasoning: string | null
          resolution_note: string | null
          resolved: boolean | null
          resolved_at: string | null
          suggested_action: string | null
          word: string
        }
        ComputedFields: never
        Insert: {
          concern_type: string
          detected_at?: string | null
          detected_during?: string | null
          id?: number
          reasoning?: string | null
          resolution_note?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          suggested_action?: string | null
          word: string
        }
        Update: {
          concern_type?: string
          detected_at?: string | null
          detected_during?: string | null
          id?: number
          reasoning?: string | null
          resolution_note?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          suggested_action?: string | null
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "vrl_data_integrity_concerns_word_fkey"
            columns: ["word"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
      vrl_diagnostic_questions: {
        Row: {
          created_at: string | null
          difficulty_weight: number | null
          display_order: number | null
          id: string
          target_track_level: number | null
          target_v_level: number | null
          test_id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          difficulty_weight?: number | null
          display_order?: number | null
          id?: string
          target_track_level?: number | null
          target_v_level?: number | null
          test_id: string
          word: string
        }
        Update: {
          created_at?: string | null
          difficulty_weight?: number | null
          display_order?: number | null
          id?: string
          target_track_level?: number | null
          target_v_level?: number | null
          test_id?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "vrl_diagnostic_questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "vrl_diagnostic_tests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vrl_diagnostic_questions_word_fkey"
            columns: ["word"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
      vrl_diagnostic_tests: {
        Row: {
          created_at: string | null
          description_ko: string | null
          estimated_minutes: number
          id: string
          is_active: boolean | null
          name_ko: string
          question_count: number
          target_axis: string
          target_domain_id: string | null
          target_track_id: string | null
          test_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description_ko?: string | null
          estimated_minutes?: number
          id?: string
          is_active?: boolean | null
          name_ko: string
          question_count?: number
          target_axis: string
          target_domain_id?: string | null
          target_track_id?: string | null
          test_type: string
        }
        Update: {
          created_at?: string | null
          description_ko?: string | null
          estimated_minutes?: number
          id?: string
          is_active?: boolean | null
          name_ko?: string
          question_count?: number
          target_axis?: string
          target_domain_id?: string | null
          target_track_id?: string | null
          test_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "vrl_diagnostic_tests_target_domain_id_fkey"
            columns: ["target_domain_id"]
            isOneToOne: false
            referencedRelation: "vocaflow_domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vrl_diagnostic_tests_target_track_id_fkey"
            columns: ["target_track_id"]
            isOneToOne: false
            referencedRelation: "vocaflow_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_reports: {
        Row: {
          by_module: NonNullable<Json>
          empathetic_note: string | null
          generated_at: string
          id: string
          total_minutes: number
          total_reviews: number
          total_words: number
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          by_module?: NonNullable<Json>
          empathetic_note?: string | null
          generated_at?: string
          id?: string
          total_minutes?: number
          total_reviews?: number
          total_words?: number
          user_id: string
          week_start: string
        }
        Update: {
          by_module?: NonNullable<Json>
          empathetic_note?: string | null
          generated_at?: string
          id?: string
          total_minutes?: number
          total_reviews?: number
          total_words?: number
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      word_familiarity: {
        Row: {
          lemma: string
          source: string
          updated_at: string
          user_id: string
          v_level: number | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          lemma: string
          source?: string
          updated_at?: string
          user_id: string
          v_level?: number | null
          verdict: string
        }
        Update: {
          lemma?: string
          source?: string
          updated_at?: string
          user_id?: string
          v_level?: number | null
          verdict?: string
        }
        Relationships: []
      }
      word_frequency_stats: {
        Row: {
          appears_every_year: boolean | null
          computed_at: string | null
          data_source_id: number
          frequency_tier: number | null
          id: string
          lexicon_id: string
          metadata: Json | null
          normalized_freq: number | null
          rank_in_source: number | null
          raw_count: number
          source: string
          year_from: number | null
          year_to: number | null
        }
        ComputedFields: never
        Insert: {
          appears_every_year?: boolean | null
          computed_at?: string | null
          data_source_id: number
          frequency_tier?: number | null
          id?: string
          lexicon_id: string
          metadata?: Json | null
          normalized_freq?: number | null
          rank_in_source?: number | null
          raw_count: number
          source: string
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          appears_every_year?: boolean | null
          computed_at?: string | null
          data_source_id?: number
          frequency_tier?: number | null
          id?: string
          lexicon_id?: string
          metadata?: Json | null
          normalized_freq?: number | null
          rank_in_source?: number | null
          raw_count?: number
          source?: string
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "word_frequency_stats_data_source_id_fkey"
            columns: ["data_source_id"]
            isOneToOne: false
            referencedRelation: "frequency_data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      word_root_links: {
        Row: {
          affix_type: string
          confidence: number | null
          created_at: string
          root_id: number
          word: string
        }
        ComputedFields: never
        Insert: {
          affix_type?: string
          confidence?: number | null
          created_at?: string
          root_id: number
          word: string
        }
        Update: {
          affix_type?: string
          confidence?: number | null
          created_at?: string
          root_id?: number
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "word_root_links_root_id_fkey"
            columns: ["root_id"]
            isOneToOne: false
            referencedRelation: "word_roots"
            referencedColumns: ["id"]
          },
        ]
      }
      word_roots: {
        Row: {
          created_at: string
          gloss_ko: string
          id: number
          meaning_en: string
          notes: string | null
          origin: string
          root: string
          variants: string[] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gloss_ko: string
          id?: never
          meaning_en: string
          notes?: string | null
          origin: string
          root: string
          variants?: string[] | null
        }
        Update: {
          created_at?: string
          gloss_ko?: string
          id?: never
          meaning_en?: string
          notes?: string | null
          origin?: string
          root?: string
          variants?: string[] | null
        }
        Relationships: []
      }
      workspace_content_delivery: {
        Row: {
          approval_id: string
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          delivered_at: string
          id: string
          line_id: string
          order_id: string | null
          qualification_id: string
          request_key: string
          role: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approval_id: string
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          delivered_at?: string
          id?: string
          line_id: string
          order_id?: string | null
          qualification_id: string
          request_key: string
          role: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          approval_id?: string
          artifact_kind?: string
          artifact_ref?: string
          artifact_revision?: string
          delivered_at?: string
          id?: string
          line_id?: string
          order_id?: string | null
          qualification_id?: string
          request_key?: string
          role?: string
          task_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_content_delivery_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "content_release_approval"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_content_delivery_line_id_user_id_workspace_id_ro_fkey"
            columns: ["line_id", "user_id", "workspace_id", "role", "task_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_demand_line"
            referencedColumns: [
              "id",
              "user_id",
              "workspace_id",
              "role",
              "task_id",
            ]
          },
          {
            foreignKeyName: "workspace_content_delivery_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "factory_order"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_content_delivery_qualification_id_artifact_kind__fkey"
            columns: [
              "qualification_id",
              "artifact_kind",
              "artifact_ref",
              "artifact_revision",
              "task_id",
              "role",
            ]
            isOneToOne: false
            referencedRelation: "content_qualification"
            referencedColumns: [
              "id",
              "artifact_kind",
              "artifact_ref",
              "artifact_revision",
              "task_id",
              "role",
            ]
          },
        ]
      }
      workspace_content_demand: {
        Row: {
          canonical: string
          core_task: string
          created_at: string
          definition_version: string
          goal_version_id: number | null
          id: string
          plan_version: number
          signature: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          canonical: string
          core_task: string
          created_at?: string
          definition_version: string
          goal_version_id?: number | null
          id?: string
          plan_version: number
          signature: string
          user_id: string
          workspace_id: string
        }
        Update: {
          canonical?: string
          core_task?: string
          created_at?: string
          definition_version?: string
          goal_version_id?: number | null
          id?: string
          plan_version?: number
          signature?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_content_demand_goal_version_id_user_id_fkey"
            columns: ["goal_version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "csat_map_goal_version"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "workspace_content_demand_workspace_id_plan_version_user_id_fkey"
            columns: ["workspace_id", "plan_version", "user_id"]
            isOneToOne: false
            referencedRelation: "learner_workspace_plan"
            referencedColumns: ["workspace_id", "plan_version", "user_id"]
          },
          {
            foreignKeyName: "workspace_content_demand_workspace_id_user_id_fkey"
            columns: ["workspace_id", "user_id"]
            isOneToOne: false
            referencedRelation: "learner_workspace"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      workspace_content_demand_line: {
        Row: {
          demand_id: string
          id: string
          line_no: number
          quantity: number
          role: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          demand_id: string
          id?: string
          line_no: number
          quantity: number
          role: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          demand_id?: string
          id?: string
          line_no?: number
          quantity?: number
          role?: string
          task_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_content_demand_line_demand_id_user_id_workspace__fkey"
            columns: ["demand_id", "user_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_demand"
            referencedColumns: ["id", "user_id", "workspace_id"]
          },
        ]
      }
      workspace_delivery_attempt: {
        Row: {
          annotation_hash: string
          annotation_ref: string
          approval_id: string
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          attempt_id: number
          delivery_id: string
          demand_id: string
          evidence: boolean
          exposure_key: string
          first_exposed_at: string | null
          first_exposure: boolean
          help_state: string
          id: string
          line_id: string
          non_evidence_reason: string | null
          order_id: string | null
          plan_version: number
          qualification_id: string
          recorded_at: string
          request_key: string
          role: string
          session_id: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          annotation_hash: string
          annotation_ref: string
          approval_id: string
          artifact_kind: string
          artifact_ref: string
          artifact_revision: string
          attempt_id: number
          delivery_id: string
          demand_id: string
          evidence: boolean
          exposure_key: string
          first_exposed_at?: string | null
          first_exposure: boolean
          help_state: string
          id?: string
          line_id: string
          non_evidence_reason?: string | null
          order_id?: string | null
          plan_version: number
          qualification_id: string
          recorded_at?: string
          request_key: string
          role: string
          session_id: string
          task_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          annotation_hash?: string
          annotation_ref?: string
          approval_id?: string
          artifact_kind?: string
          artifact_ref?: string
          artifact_revision?: string
          attempt_id?: number
          delivery_id?: string
          demand_id?: string
          evidence?: boolean
          exposure_key?: string
          first_exposed_at?: string | null
          first_exposure?: boolean
          help_state?: string
          id?: string
          line_id?: string
          non_evidence_reason?: string | null
          order_id?: string | null
          plan_version?: number
          qualification_id?: string
          recorded_at?: string
          request_key?: string
          role?: string
          session_id?: string
          task_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_delivery_attempt_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "content_release_approval"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "learning_first_attempts"
            referencedColumns: ["attempt_id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "learning_task_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_delivery"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_demand"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "workspace_content_demand_line"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "factory_order"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_delivery_attempt_qualification_id_fkey"
            columns: ["qualification_id"]
            isOneToOne: false
            referencedRelation: "content_qualification"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      csat_items_public: {
        Row: {
          answer: number | null
          exam_id: string | null
          grade: number | null
          high_score: boolean | null
          id: string | null
          in_scope: boolean | null
          no: number | null
          organizer: string | null
          points: number | null
          section: string | null
          stem: string | null
          type_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "csat_items_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "csat_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "csat_items_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "csat_types"
            referencedColumns: ["id"]
          },
        ]
      }
      csat_source_operations: {
        Row: {
          article_id: string | null
          cache_state: string | null
          can_use: boolean | null
          current_cefr: string | null
          current_source_status: string | null
          current_source_updated_at: string | null
          current_title: string | null
          current_v_level: number | null
          effective_status: string | null
          excerpt_evidence: Json | null
          input: Json | null
          linked_items: number | null
          measured_at: string | null
          policy_version: number | null
          quality_flags: string[] | null
          result: Json | null
          source: string | null
          source_updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      csat_source_operations_summary: {
        Row: {
          counts: Json | null
          measured_at: string | null
          policy_version: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      csat_stage_catalog: {
        Row: {
          cefr_level: string | null
          display_only: boolean | null
          id: string | null
          kind: string | null
          lexical_noise: number | null
          license_class: string | null
          register: string | null
          stage_band: string | null
          syntax_score: Json | null
          title: string | null
          v_level: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      funnel_events_dedup: {
        Row: {
          client_event_id: string | null
          event: string | null
          id: number | null
          meta: Json | null
          occurred_at: string | null
          surface: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      learning_first_attempts: {
        Row: {
          activity: string | null
          after_explanation: boolean | null
          after_viewed_first: boolean | null
          answered_at: string | null
          attempt_id: number | null
          help_level: string | null
          is_correct: boolean | null
          item_ref: string | null
          phase: string | null
          session_id: string | null
          synthetic: boolean | null
          task_key: string | null
          timing_uncertain: boolean | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "learning_task_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      library_seed_catalog_view: {
        Row: {
          author: string | null
          author_birth_year: number | null
          author_death_year: number | null
          cover_url: string | null
          curation_meta: Json | null
          curation_status: string | null
          dedup_key: string | null
          description: string | null
          enriched_at: string | null
          est_v_level: number | null
          fetched_at: string | null
          genre: string | null
          id: string | null
          imported_book_id: string | null
          imported_to_books: boolean | null
          language: string | null
          popularity_rank: number | null
          published_year: number | null
          reading_time_minutes: number | null
          shadowed_by_se: boolean | null
          source: string | null
          source_id: string | null
          source_url: string | null
          subjects: string[] | null
          title: string | null
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          author_birth_year?: number | null
          author_death_year?: number | null
          cover_url?: string | null
          curation_meta?: Json | null
          curation_status?: string | null
          dedup_key?: string | null
          description?: string | null
          enriched_at?: string | null
          est_v_level?: number | null
          fetched_at?: string | null
          genre?: string | null
          id?: string | null
          imported_book_id?: string | null
          imported_to_books?: boolean | null
          language?: string | null
          popularity_rank?: number | null
          published_year?: number | null
          reading_time_minutes?: number | null
          shadowed_by_se?: never
          source?: string | null
          source_id?: string | null
          source_url?: string | null
          subjects?: string[] | null
          title?: string | null
          word_count?: number | null
        }
        Update: {
          author?: string | null
          author_birth_year?: number | null
          author_death_year?: number | null
          cover_url?: string | null
          curation_meta?: Json | null
          curation_status?: string | null
          dedup_key?: string | null
          description?: string | null
          enriched_at?: string | null
          est_v_level?: number | null
          fetched_at?: string | null
          genre?: string | null
          id?: string | null
          imported_book_id?: string | null
          imported_to_books?: boolean | null
          language?: string | null
          popularity_rank?: number | null
          published_year?: number | null
          reading_time_minutes?: number | null
          shadowed_by_se?: never
          source?: string | null
          source_id?: string | null
          source_url?: string | null
          subjects?: string[] | null
          title?: string | null
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "library_seed_catalog_imported_book_id_fkey"
            columns: ["imported_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      mv_lemma_dominant_pos: {
        Row: {
          dominant_pos: string | null
          evidence_occurrences: number | null
          lemma: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "library_book_vocabularies_lemma_fkey"
            columns: ["lemma"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
      textbook_curriculum_vocab_mv: {
        Row: {
          list_tag: string | null
          word_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      textbook_shelf_inventory_mv: {
        Row: {
          explained_count: number | null
          item_count: number | null
          item_type: string | null
          v_level: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      textbook_shelf_sources_mv: {
        Row: {
          item_count: number | null
          source_family: string | null
          v_level: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_book_extraction_stats: {
        Row: {
          book_id: string | null
          extracted_count: number | null
          learnable_coverage_pct: number | null
          lemma_bound: number | null
          lemma_coverage_pct: number | null
          lemma_unbound: number | null
          noise_count: number | null
          resolved_other_count: number | null
          resolved_pct: number | null
          unresolved_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "library_book_vocabularies_library_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      v_text_content: {
        Row: {
          cefr_level: string | null
          chapter_idx: number | null
          chapter_title: string | null
          chapter_word_count: number | null
          content: string | null
          current_paragraph_idx: number | null
          id: string | null
          library_book_id: string | null
          paragraph_offsets: number[] | null
          progress_percent: number | null
          sentence_offsets: number[] | null
          status: string | null
          title: string | null
          user_book_group_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "texts_library_book_id_fkey"
            columns: ["library_book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      v_topic_word_salience: {
        Row: {
          doc_freq: number | null
          first_seen_at: string | null
          last_seen_at: string | null
          salience: number | null
          source_id: string | null
          term_freq: number | null
          topic_total: number | null
          word: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "topic_word_stats_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "topic_corpus_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_word_stats_word_fkey"
            columns: ["word"]
            isOneToOne: false
            referencedRelation: "shared_dictionary"
            referencedColumns: ["word"]
          },
        ]
      }
    }
    Functions: {
      _assert_admin_or_service: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _assert_self_or_service: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      _enroll_book_subscribe_word_sets: {
        Args: { p_book_id: string; p_user_id: string }
        Returns: undefined
      }
      _extract_composite_score: {
        Args: {
          p_example_en: string
          p_freq_in_unit: number
          p_frequency_rank: number
          p_skill_level: number
          p_unit_max_freq: number
          p_unit_v_level: number
          p_v_level: number
          p_verified: boolean
        }
        Returns: number
      }
      _reading_canonical_json: { Args: { p_value: Json }; Returns: string }
      _reading_json_hash: { Args: { p_value: Json }; Returns: string }
      _reading_production_evidence: {
        Args: { p_group_id: string }
        Returns: Json
      }
      _reading_production_volume_check: {
        Args: { p_orders: Json; p_sections: Json }
        Returns: Json
      }
      _reading_target_key: { Args: { p_target: Json }; Returns: string }
      _reading_verify_ed25519: {
        Args: { p_public_key: string; p_record: Json }
        Returns: boolean
      }
      acp_article_rollup: {
        Args: Record<PropertyKey, never>
        Returns: {
          cefr_level: string
          items: number
          register: string
        }[]
      }
      acp_batch_independent_lines: {
        Args: { p_batch_id: string }
        Returns: number
      }
      acp_claim_compose_jobs: {
        Args: { p_limit?: number; p_stale_minutes?: number; p_worker: string }
        Returns: {
          activities: string[]
          article_id: string | null
          attempts: number
          avg_sentence_words: number
          batch_id: string | null
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          directives: string[]
          id: string
          last_error: string | null
          register: string
          skill_focus: string
          source_article_id: string | null
          status: string
          target_v_level: number
          track: string
          updated_at: string
          words_max: number
          words_min: number
        }[]
        SetofOptions: {
          from: "*"
          to: "article_compose_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      acp_classify_license: { Args: { p_license: string }; Returns: string }
      acp_compose_shelf_candidates: {
        Args: { p_batch_id: string }
        Returns: {
          content: string
          id: string
          reason: string
          source: string
          title: string
        }[]
      }
      acp_prune_compose_candidates: {
        Args: { p_days?: number }
        Returns: number
      }
      admin_archive_article: {
        Args: { p_article_id: string }
        Returns: undefined
      }
      admin_archive_book: { Args: { p_book_id: string }; Returns: string }
      admin_bulk_requeue_articles: {
        Args: { p_article_ids: string[] }
        Returns: {
          blocked_by_published: number
          blocked_by_users: number
          deleted_count: number
          seed_unlocked: number
          skipped_count: number
          word_sets_deleted: number
        }[]
      }
      admin_bulk_requeue_books: {
        Args: { p_book_ids: string[] }
        Returns: {
          blocked_by_published: number
          blocked_by_users: number
          deleted_count: number
          seed_unlocked: number
          skipped_count: number
          word_sets_deleted: number
        }[]
      }
      admin_bulk_set_books_curating: {
        Args: { p_book_ids: string[] }
        Returns: {
          blocked_by_published: number
          blocked_by_users: number
          skipped_count: number
          updated_count: number
          word_sets_deleted: number
        }[]
      }
      admin_collect_content_gate_metrics: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_collect_db_health_integrity: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_collect_db_health_metrics: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_collect_db_health_queues: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_collect_quality_metrics: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      admin_create_source_slot_order: {
        Args: {
          p_band: string
          p_kind: string
          p_note: string
          p_source: string
          p_stop_rule?: Json
          p_target_count: number
          p_type: string
        }
        Returns: string
      }
      admin_csat_genre_baseline: {
        Args: Record<PropertyKey, never>
        Returns: {
          abstraction: string
          field: string
          mode: string
          n: number
          register: string
          retired: boolean
          type_id: string
          type_name: string
          words: number
          words_n: number
        }[]
      }
      admin_csat_origin_kinds: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience_level: string
          decade: string
          field: string
          n: number
          oa_status: string
          scope: string
          source_kind: string
          type_id: string
          type_name: string
        }[]
      }
      admin_db_health_live: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_delete_article: {
        Args: { p_article_id: string }
        Returns: {
          deleted_article_id: string
          seed_unlocked: number
          status_was: string
          word_sets_deleted: number
        }[]
      }
      admin_delete_book: {
        Args: { p_book_id: string }
        Returns: {
          deleted_book_id: string
          seed_unlocked: number
          status_was: string
          texts_unlinked: number
          word_sets_deleted: number
        }[]
      }
      admin_enqueue_article: {
        Args: {
          p_audio_url?: string
          p_author?: string
          p_content?: string
          p_feed_id?: string
          p_feed_label?: string
          p_license?: string
          p_published_at?: string
          p_source: string
          p_source_id: string
          p_title: string
          p_url?: string
        }
        Returns: string
      }
      admin_enqueue_book: {
        Args: {
          p_author?: string
          p_author_birth_year?: number
          p_author_death_year?: number
          p_license?: string
          p_source: string
          p_source_id: string
          p_title: string
        }
        Returns: string
      }
      admin_force_publish_article: {
        Args: { p_article_id: string }
        Returns: undefined
      }
      admin_force_publish_book: { Args: { p_book_id: string }; Returns: string }
      admin_record_db_health_checkpoint: {
        Args: { p_label: string; p_note?: string; p_phase: string }
        Returns: string
      }
      admin_requeue_article: {
        Args: { p_article_id: string }
        Returns: undefined
      }
      admin_requeue_book: { Args: { p_book_id: string }; Returns: string }
      admin_revert_published_article: {
        Args: { p_article_id: string }
        Returns: {
          deleted_word_sets: number
          reverted_article_id: string
        }[]
      }
      admin_revert_published_book: {
        Args: { p_book_id: string }
        Returns: {
          deleted_word_sets: number
          reverted_book_id: string
        }[]
      }
      admin_run_db_health_action: {
        Args: {
          p_action: string
          p_finding_id?: number
          p_reason?: string
          p_target?: string
        }
        Returns: Json
      }
      admin_set_db_health_finding_status: {
        Args: { p_id: number; p_note?: string; p_status: string }
        Returns: undefined
      }
      admin_set_source_demand_plan: {
        Args: {
          p_books: number
          p_demand_id: string
          p_items_per_book: number
          p_note: string
          p_passages_per_book: number
        }
        Returns: undefined
      }
      admin_set_source_demand_plan_v2: {
        Args: {
          p_books: number
          p_demand_id: string
          p_evidence: string
          p_items_per_book: number
          p_note: string
          p_passages_per_book: number
          p_status: string
        }
        Returns: undefined
      }
      admin_set_source_slot_order_status: {
        Args: {
          p_id: string
          p_progress: Json
          p_result: Json
          p_status: string
        }
        Returns: undefined
      }
      admin_set_source_slot_reuse_rule: {
        Args: { p_mode: string }
        Returns: undefined
      }
      admin_set_source_slot_setting: {
        Args: { p_key: string; p_value: Json }
        Returns: undefined
      }
      admin_source_band_mix: {
        Args: Record<PropertyKey, never>
        Returns: {
          band_fit: string
          exam_band: string
          n: number
          source: string
        }[]
      }
      admin_source_demand_plans: {
        Args: Record<PropertyKey, never>
        Returns: {
          books: number
          demand_id: string
          items_per_book: number
          note: string
          passages_per_book: number
          updated_at: string
        }[]
      }
      admin_source_demand_plans_v2: {
        Args: Record<PropertyKey, never>
        Returns: {
          books: number
          demand_id: string
          evidence: string
          items_per_book: number
          note: string
          passages_per_book: number
          status: string
          updated_at: string
        }[]
      }
      admin_source_ledger_gaps: {
        Args: Record<PropertyKey, never>
        Returns: {
          expected: number
          label: string
          loaded: number
          missing: number
        }[]
      }
      admin_source_route_pass_rates: {
        Args: Record<PropertyKey, never>
        Returns: {
          inserted: number
          item_type: string
          last_recorded_at: string
          orders: number
          pass_rate: number
          passed: number
          reject_codes: Json
          rough: boolean
          rounds: number
          route: string
        }[]
      }
      admin_source_route_typed: {
        Args: Record<PropertyKey, never>
        Returns: {
          item_type: string
          rounds: number
          route: string
          typed: number
          typed_of: number
        }[]
      }
      admin_source_seed_cards: {
        Args: Record<PropertyKey, never>
        Returns: {
          card_id: string
          closeness: number
          created_at: string
          field: string
          key_terms: string[]
          mode: string
          origin_closeness: number
          origin_id: string
          origin_kind: string
          origin_publisher: string
          origin_title: string
          origin_year: number
          picked_by: string
          public_scope: string
          register: string
          rights_bundle: string
          source_url: string
          thesis_skeleton: Json
          topic: string
        }[]
      }
      admin_source_slot_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          all_spans: number
          band: string
          type: string
          typed_spans: number
          used_spans: number
        }[]
      }
      admin_source_slot_fit_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          band: string
          fit_marked: number
          fit_yes: number
          type: string
        }[]
      }
      admin_source_slot_genre_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          band: string
          genre: string
          n: number
          type: string
        }[]
      }
      admin_source_slot_orders: {
        Args: { p_status?: string }
        Returns: {
          band: string
          created_at: string
          created_by: string
          id: string
          kind: string
          note: string
          progress: Json
          result: Json
          source: string
          status: string
          stop_rule: Json
          target_count: number
          type: string
          updated_at: string
        }[]
      }
      admin_source_slot_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          key: string
          updated_at: string
          value: Json
        }[]
      }
      admin_source_slot_spans: {
        Args: { p_band: string; p_limit?: number; p_type: string }
        Returns: {
          article_id: string
          as_type: string
          band_fit: string
          exclude_reason: string
          level: string
          quality: number
          source: string
          span_id: string
          title: string
          used: boolean
          word_count: number
        }[]
      }
      admin_source_slot_spec: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience_mix: Json | null
          authored_only: boolean
          band: string
          basis: string
          decade_mix: Json | null
          demand_source: string
          edit_rules_ref: string | null
          genre_mix: Json | null
          item_type: string
          length_window: Json | null
          source_kind_mix: Json | null
          status: string
          structure_req: string[]
          updated_at: string
          updated_by: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "source_slot_spec"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_source_span_fits: {
        Args: { p_band: string; p_type: string }
        Returns: {
          fit: string
          reason: string
          span_id: string
        }[]
      }
      admin_source_yield: {
        Args: Record<PropertyKey, never>
        Returns: {
          articles: number
          below: number
          exclude_reasons: Json
          in_band: number
          judged: number
          not_used: number
          source: string
          unjudged: number
        }[]
      }
      admin_vrl_cron_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          jobid: number
          jobname: string
          schedule: string
        }[]
      }
      admin_vrl_cron_runs: {
        Args: Record<PropertyKey, never>
        Returns: {
          end_time: string
          job_name: string
          return_message: string
          runid: number
          start_time: string
          status: string
        }[]
      }
      admin_vrl_diagnostic_use: {
        Args: Record<PropertyKey, never>
        Returns: {
          name_ko: string
          taken_count: number
          test_id: string
          test_type: string
        }[]
      }
      admin_vrl_snapshot_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          scope: string
          taken_reason: string
        }[]
      }
      admin_vrl_track_distribution: {
        Args: Record<PropertyKey, never>
        Returns: {
          level: number
          track_id: string
          user_count: number
        }[]
      }
      admin_vrl_v_level_distribution: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          v_level: number
        }[]
      }
      analyze_and_apply_comprehensive_diagnostic_result: {
        Args: { p_result_id: string }
        Returns: {
          confidence: number
          estimated_track_levels: Json
          estimated_v_level: number
          per_level: Json
          user_id: string
        }[]
      }
      analyze_and_apply_diagnostic_result: {
        Args: { p_result_id: string }
        Returns: {
          confidence: number
          estimated_v_level: number
          per_level: Json
          snapshot_id: string
        }[]
      }
      analyze_and_apply_track_diagnostic_result: {
        Args: { p_result_id: string }
        Returns: {
          confidence: number
          estimated_track_level: number
          per_level: Json
          track_id: string
          user_id: string
        }[]
      }
      analyze_book_vrl: { Args: { p_book_id: string }; Returns: Json }
      analyze_diagnostic_result: {
        Args: { p_result_id: string }
        Returns: {
          confidence: number
          estimated_v_level: number
          per_level: Json
        }[]
      }
      analyze_track_diagnostic_result: {
        Args: { p_result_id: string }
        Returns: {
          confidence: number
          estimated_track_level: number
          per_level: Json
          track_id: string
        }[]
      }
      apply_diagnostic_result: {
        Args: { p_diagnostic_id: string }
        Returns: string
      }
      apply_topic_categories: {
        Args: {
          p_dry_run?: boolean
          p_max_words?: number
          p_min_doc_freq?: number
          p_min_salience?: number
          p_source_id: string
        }
        Returns: Json
      }
      approve_reading_production_output: {
        Args: {
          p_output_hash: string
          p_snapshot_hash: string
          p_snapshot_id: string
        }
        Returns: Json
      }
      approve_reading_production_output_by_agent: {
        Args: {
          p_output_hash: string
          p_receipt: Json
          p_snapshot_hash: string
          p_snapshot_id: string
        }
        Returns: Json
      }
      approve_reading_promotion: {
        Args: { p_rationale: string; p_request: Json }
        Returns: Json
      }
      archive_book_pipeline_messages: {
        Args: { p_book_id: string }
        Returns: number
      }
      article_coverage_from_words: {
        Args: { p_freqs: number[]; p_words: string[] }
        Returns: Json
      }
      article_practice_availability: {
        Args: Record<PropertyKey, never>
        Returns: {
          article_id: string
          item_count: number
        }[]
      }
      article_practice_items: {
        Args: { p_article_id: string }
        Returns: {
          id: string
          paragraph_idx: number
          payload: Json
          type: string
        }[]
      }
      article_practice_receipt_capture: {
        Args: {
          p_answer_key_sha256: string
          p_article_id: string
          p_choice: number
          p_item_id: string
          p_item_type: string
          p_presentation: Json
          p_res: Json
          p_text_id: string
        }
        Returns: Json
      }
      article_practice_receipt_presentation: {
        Args: {
          p_article_id: string
          p_choice: number
          p_item_id: string
          p_presented: Json
        }
        Returns: Record<string, unknown>
      }
      audit_book_extraction: { Args: { p_book_id: string }; Returns: number }
      authored_ai_qualify: {
        Args: {
          p_annotation_ref: string
          p_axes: Json
          p_evidence_ids: string[]
          p_ref: string
          p_role: string
        }
        Returns: string
      }
      authored_group_refs: { Args: { p_ref: string }; Returns: string[] }
      authored_item_gold_hash: { Args: { p_ref: string }; Returns: string }
      authored_item_register: {
        Args: {
          p_annotation_ref: string
          p_body: Json
          p_gold: Json
          p_group: string
          p_intended_role: string
          p_provenance: Json
          p_ref: string
          p_role_class: string
          p_task: string
          p_task_key: string
        }
        Returns: string
      }
      authored_item_revision: { Args: { p_ref: string }; Returns: string }
      authored_supply_decision_state: {
        Args: { p_qualification: string }
        Returns: string
      }
      auto_curate_book: { Args: { p_book_id: string }; Returns: string }
      auto_promote_track_level_for_user: {
        Args: { p_track_id: string; p_user_id: string }
        Returns: {
          mastered_count: number
          new_level: number
          old_level: number
          promoted: boolean
          reason: string
          threshold: number
          track_id: string
        }[]
      }
      auto_promote_v_level_for_user: {
        Args: { p_user_id: string }
        Returns: {
          mastered_count: number
          new_level: number
          old_level: number
          promoted: boolean
          reason: string
          threshold: number
        }[]
      }
      backfill_book_lemmas: { Args: { p_book_id: string }; Returns: number }
      bank_grade_item: {
        Args: { p_answer: Json; p_item_id: string; p_lesson_id: string }
        Returns: Json
      }
      bank_item_digest: {
        Args: { p_answer_key: Json; p_payload: Json }
        Returns: string
      }
      bank_item_is_current: { Args: { p_item_id: string }; Returns: boolean }
      bank_lesson_finish: {
        Args: { p_explanation_opened?: boolean; p_lesson_id: string }
        Returns: string
      }
      bank_lesson_items: {
        Args: { p_lesson_id: string }
        Returns: {
          id: string
          paragraph_idx: number
          payload: Json
          pos: number
          ref_title: string
          type: string
        }[]
      }
      bank_lesson_open: { Args: { p_lesson_id: string }; Returns: boolean }
      bank_lesson_start: { Args: { p_lesson_id: string }; Returns: string }
      bank_product_bands: {
        Args: { p_product_ids: string[] }
        Returns: {
          exam_band: string
          n: number
          product_id: string
        }[]
      }
      bank_product_outline: {
        Args: { p_product_id: string }
        Returns: {
          est_minutes: number
          item_count: number
          item_type: string
          lesson_id: string
          lesson_no: number
          unit_id: string
          unit_no: number
        }[]
      }
      bank_products_for: {
        Args: { p_basis: string; p_item_types?: string[]; p_map_task: string }
        Returns: {
          basis: string
          edition: number
          id: string
          item_types: string[]
          items_per_lesson: number
          kind: string
          lesson_minutes: number
          lessons_per_unit: number
          map_task: string
          method: string
          passage_band: string
          passage_sent_avg: number
          passage_vl_avg: number
          revision: number
          title: string
          units: number
        }[]
      }
      bank_progress: {
        Args: { p_product_id: string }
        Returns: {
          attempted: number
          correct: number
          done: boolean
          last_at: string
          lesson_id: string
          lesson_no: number
          seconds: number
          unit_no: number
        }[]
      }
      book_quiz_coverage: {
        Args: { p_book_id: string }
        Returns: {
          chapters_total: number
          chapters_with_quiz: number
          questions_total: number
        }[]
      }
      books_needing_audit: {
        Args: { p_limit?: number }
        Returns: {
          computed_at: string
          library_book_id: string
          title: string
        }[]
      }
      bulk_compute_cefrj_for_all_sources: {
        Args: Record<PropertyKey, never>
        Returns: {
          cefrj_assigned: number
          errors: number
          source: string
          total_books: number
        }[]
      }
      calc_domain_level: {
        Args: { p_domain: string; p_word: string }
        Returns: number
      }
      calc_skill_level: { Args: { p_word: string }; Returns: number }
      calc_track_level: {
        Args: { p_track: string; p_word: string }
        Returns: number
      }
      calc_v_level: { Args: { p_word: string }; Returns: number }
      calculate_next_review_due:
        | {
            Args: {
              p_activity_score: number
              p_confidence: number
              p_source: string
            }
            Returns: string
          }
        | { Args: { p_user_id: string }; Returns: string }
      calculate_user_v_level_from_mastery: {
        Args: { p_user_id: string }
        Returns: {
          confidence: number
          evidence: Json
          sample_size: number
          suggested_level: number
        }[]
      }
      capture_reading_production_snapshot: {
        Args: { p_group_id: string }
        Returns: Json
      }
      claim_topic_corpus_batch: {
        Args: { p_limit?: number; p_source_id?: string }
        Returns: {
          external_id: string
          id: string
          source_id: string
          title: string
          url: string
        }[]
      }
      classify_archaic_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          marked_addable: number
          marked_processed: number
          remaining_pending: number
        }[]
      }
      close_missing_db_health_findings: {
        Args: { p_seen: string[] }
        Returns: number
      }
      collect_archaic_candidates: {
        Args: { p_book_id: string }
        Returns: number
      }
      collect_content_gate_metrics: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      collect_db_health_integrity: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      collect_db_health_metrics: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      collect_db_health_queues: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      collect_quality_metrics: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      commit_article_analysis: {
        Args: {
          p_analysis: Json
          p_article_id: string
          p_claimed_revision: string
          p_source_content: string
        }
        Returns: Json
      }
      commit_chapter_vocab: {
        Args: { p_book_id: string; p_chapter_idx: number }
        Returns: number
      }
      compute_article_coverage: {
        Args: { p_article_id: string }
        Returns: boolean
      }
      compute_article_coverage_batch: {
        Args: { p_after?: string; p_limit?: number; p_status: string }
        Returns: {
          last_id: string
          processed: number
          skipped: number
        }[]
      }
      compute_article_syntax: {
        Args: { p_article_id: string }
        Returns: undefined
      }
      compute_article_vrl: {
        Args: { p_article_id: string }
        Returns: undefined
      }
      compute_book_cefrj: { Args: { p_book_id: string }; Returns: undefined }
      compute_book_chapter_v_levels: {
        Args: { p_book_id: string }
        Returns: undefined
      }
      compute_book_coverage: { Args: { p_book_id: string }; Returns: undefined }
      compute_book_difficulty: {
        Args: { p_book_id: string }
        Returns: undefined
      }
      compute_book_syntax: { Args: { p_book_id: string }; Returns: undefined }
      compute_book_vrl: { Args: { p_book_id: string }; Returns: undefined }
      compute_frequency_tier: { Args: { p_raw_count: number }; Returns: number }
      compute_syntax_score: { Args: { p_content: string }; Returns: Json }
      content_ai_decision_ok: {
        Args: { p_gold_hash: string; p_ref: string; p_revision: string }
        Returns: boolean
      }
      content_ai_decision_record: {
        Args: { p_receipt: Json; p_ref: string }
        Returns: string
      }
      content_ai_decision_revoke: {
        Args: { p_decision: string; p_reason: string }
        Returns: undefined
      }
      content_gate_publishable: {
        Args: { p_id: string; p_scope: string }
        Returns: boolean
      }
      content_human_decision_ok: {
        Args: {
          p_artifact_kind: string
          p_kind: string
          p_ref: string
          p_revision: string
          p_scope: string[]
          p_subject_hash: string
        }
        Returns: boolean
      }
      content_human_decision_record: {
        Args: {
          p_artifact_kind: string
          p_attest: string
          p_basis: string
          p_evidence_ref: string
          p_kind: string
          p_note?: string
          p_ref: string
          p_revision: string
          p_scope: string[]
          p_subject_hash: string
        }
        Returns: string
      }
      content_human_decision_revoke: {
        Args: { p_decision: string; p_reason: string }
        Returns: undefined
      }
      content_qualification_record: {
        Args: {
          p_analysis_revision: string
          p_annotation_hash: string
          p_annotation_ref: string
          p_axes: Json
          p_defects: string[]
          p_evidence_ids: string[]
          p_gold_hash: string
          p_gold_revision: string
          p_kind: string
          p_method: string
          p_ref: string
          p_revision: string
          p_role: string
          p_rules_version: string
          p_source_hash: string
          p_source_revision: string
          p_supersedes?: string
          p_task: string
        }
        Returns: string
      }
      content_release_approve: {
        Args: { p_note?: string; p_qualification: string; p_scope: string }
        Returns: string
      }
      content_release_revoke: {
        Args: { p_approval: string; p_reason: string }
        Returns: undefined
      }
      count_article_vocab_prunable: {
        Args: { p_pct?: number }
        Returns: number
      }
      cron_auto_promote_all_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          base_promoted: number
          failed: number
          total_users: number
          track_promoted: number
        }[]
      }
      csat_analysis_hash: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["csat_item_analyses"]["Row"],
            Database["public"]["Tables"]["csat_item_analyses"]["ComputedFields"]
          >
        }
        Returns: string
      }
      csat_blind_protocol_valid: { Args: { p_run: string }; Returns: boolean }
      csat_blind_source_unseen: {
        Args: { p_actor: string; p_before: string; p_item: string }
        Returns: boolean
      }
      csat_chart_analysis_bindable: {
        Args: { p_analysis: string; p_input_hash: string }
        Returns: boolean
      }
      csat_chart_analysis_ready: {
        Args: { p_analysis: string }
        Returns: boolean
      }
      csat_chart_receipt_valid: {
        Args: { p_before: string; p_run: string }
        Returns: boolean
      }
      csat_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          analyzed: number
          covered_points: number
          covers_99: boolean
          exam_id: string
          in_scope_items: number
          kind: string
          label: string
          published: number
          scope_points: number
        }[]
      }
      csat_coverage_scoped: {
        Args: { p_grade?: number; p_organizer?: string }
        Returns: {
          analyzed: number
          covered_points: number
          covers_99: boolean
          exam_id: string
          grade: number
          in_scope_items: number
          kind: string
          label: string
          published: number
          scope_points: number
        }[]
      }
      csat_current_chart_asset: { Args: { p_item: string }; Returns: string }
      csat_current_units_hash: { Args: { p_item: string }; Returns: string }
      csat_current_units_many: {
        Args: { p_items: string[] }
        Returns: {
          input_hash: string
          item_id: string
          units: Json
          units_hash: string
          units_version: number
        }[]
      }
      csat_dx_activate_settings: {
        Args: { p_by: string; p_note: string; p_settings: Json }
        Returns: number
      }
      csat_dx_record_session: {
        Args: { p_responses: Json; p_session: Json }
        Returns: string
      }
      csat_dx_save_item_tagging: {
        Args: {
          p_by: string
          p_ebs: boolean
          p_error_rate: number
          p_item_id: string
          p_traps: Json
          p_weights: Json
        }
        Returns: undefined
      }
      csat_ec_add_detector_signal: {
        Args: {
          p_boundary_key: string
          p_detector_version: string
          p_evidence_ids: string[]
          p_item_no: number
          p_probe_required: boolean
          p_session: string
          p_taxonomy: string
        }
        Returns: number
      }
      csat_ec_add_probe_response: {
        Args: {
          p_item_no: number
          p_session: string
          p_session_cap?: number
          p_value: Json
        }
        Returns: string
      }
      csat_ec_add_process_evidence: {
        Args: {
          p_item_no: number
          p_kind: string
          p_session: string
          p_supersedes?: string
          p_value: Json
        }
        Returns: string
      }
      csat_ec_add_student_claim: {
        Args: {
          p_code?: string
          p_group: string
          p_item_no: number
          p_session: string
          p_supersedes?: string
          p_taxonomy: string
        }
        Returns: string
      }
      csat_ec_ai_export: {
        Args: { p_item_no: number; p_round: number; p_session: string }
        Returns: Json
      }
      csat_ec_ai_import: {
        Args: { p_claims: Json; p_round: number; p_run: Json }
        Returns: number
      }
      csat_ec_ai_taxonomy: { Args: { p_version: string }; Returns: Json }
      csat_ec_attach_judgment_boundaries: {
        Args: {
          p_boundary_keys: string[]
          p_judgment: number
          p_probe_required: boolean
        }
        Returns: undefined
      }
      csat_ec_blind_queue: {
        Args: { p_round: number }
        Returns: {
          answer: Json
          choices: Json
          chosen_option: number
          item_id: string
          item_no: number
          my_judged: boolean
          passage: string
          process_evidence: Json
          session_id: string
          stem: string
        }[]
      }
      csat_ec_canonical_input:
        | { Args: { p_item_no: number; p_session: string }; Returns: Json }
        | {
            Args: { p_item_no: number; p_profile: string; p_session: string }
            Returns: Json
          }
      csat_ec_capture_close: {
        Args: { p_exam: string; p_reason: string; p_user: string }
        Returns: number
      }
      csat_ec_capture_event: {
        Args: { p_event: string; p_meta: Json; p_user: string }
        Returns: undefined
      }
      csat_ec_capture_finish: { Args: { p_session: string }; Returns: Json }
      csat_ec_capture_open: { Args: { p_session: string }; Returns: string }
      csat_ec_choice_trap_map_approved: {
        Args: { p_map: string }
        Returns: boolean
      }
      csat_ec_close_tombstone: {
        Args: { p_id: number; p_reason: string }
        Returns: undefined
      }
      csat_ec_confirm_session: {
        Args: {
          p_judged_each: boolean
          p_session: string
          p_took_exam: boolean
        }
        Returns: number
      }
      csat_ec_detect_boundaries: {
        Args: { p_item_no: number; p_session: string; p_trigger: string }
        Returns: string
      }
      csat_ec_detect_boundaries_rerun: {
        Args: { p_item_no: number; p_session: string }
        Returns: string
      }
      csat_ec_effective_answer: {
        Args: { p_item_no: number; p_session: string }
        Returns: Json
      }
      csat_ec_embargoed_exams: {
        Args: { p_exams: string[] }
        Returns: string[]
      }
      csat_ec_embargoed_items: {
        Args: { p_items: string[] }
        Returns: string[]
      }
      csat_ec_item_input_hash: {
        Args: { p_item_no: number; p_session: string }
        Returns: string
      }
      csat_ec_judgment_input_hash:
        | { Args: { p_item_no: number; p_session: string }; Returns: string }
        | {
            Args: { p_item_no: number; p_profile: string; p_session: string }
            Returns: string
          }
      csat_ec_my_capture_state: { Args: { p_session: string }; Returns: Json }
      csat_ec_my_key: { Args: Record<PropertyKey, never>; Returns: string }
      csat_ec_my_pending_probes: {
        Args: { p_session: string }
        Returns: {
          boundary_key: string
          item_no: number
          probe_key: string
          taxonomy_version: string
        }[]
      }
      csat_ec_my_process_evidence: {
        Args: { p_session: string }
        Returns: {
          created_at: string
          id: string
          item_no: number
          kind: string
          value: Json
        }[]
      }
      csat_ec_outcomes: { Args: { p_scope: string }; Returns: string[] }
      csat_ec_pilot_eligible: {
        Args: { p_item_no: number; p_session: string }
        Returns: boolean
      }
      csat_ec_record_quality_rq1: {
        Args: { p_session: string }
        Returns: string
      }
      csat_ec_record_quality_rq1_signals: {
        Args: { p_session: string }
        Returns: Json
      }
      csat_ec_record_session_held: {
        Args: {
          p_config: Json
          p_evidence_eligible: boolean
          p_participant: boolean
          p_responses: Json
          p_session: Json
          p_targets: number[]
          p_taxonomy: string
        }
        Returns: Json
      }
      csat_ec_reveal_state: { Args: { p_session: string }; Returns: Json }
      csat_ec_reveal_view: { Args: { p_round: number }; Returns: Json }
      csat_ec_round_advance: {
        Args: { p_reason?: string; p_round: number; p_to: string }
        Returns: undefined
      }
      csat_ec_round_assign: {
        Args: {
          p_pre_disclosed?: string[]
          p_reviewer: string
          p_round: number
          p_slot: string
        }
        Returns: undefined
      }
      csat_ec_round_create:
        | {
            Args: {
              p_choice_trap_map: string
              p_eligibility: Json
              p_quality_rule: string
              p_taxonomy: string
            }
            Returns: number
          }
        | {
            Args: {
              p_choice_trap_map: string
              p_eligibility: Json
              p_evidence_profile: string
              p_quality_rule: string
              p_taxonomy: string
            }
            Returns: number
          }
      csat_ec_round_inputs_intact: {
        Args: { p_item_no?: number; p_round: number; p_session?: string }
        Returns: boolean
      }
      csat_ec_round_material: {
        Args: { p_round: number }
        Returns: {
          answer: Json
          choices: Json
          chosen_option: number
          item_id: string
          item_no: number
          passage: string
          process_evidence: Json
          session_id: string
          stem: string
          student_category: Json
        }[]
      }
      csat_ec_round_reveal: { Args: { p_round: number }; Returns: undefined }
      csat_ec_round_set_targets: {
        Args: { p_refs: Json; p_round: number }
        Returns: number
      }
      csat_ec_round_start_blind: { Args: { p_round: number }; Returns: string }
      csat_ec_submit_adjudication:
        | {
            Args: {
              p_contributing: string[]
              p_excluded: string[]
              p_item_no: number
              p_note: string
              p_outcome: string
              p_primary: string
              p_round: number
              p_session: string
            }
            Returns: number
          }
        | {
            Args: {
              p_boundary_keys: string[]
              p_candidates: string[]
              p_contributing: string[]
              p_excluded: string[]
              p_item_no: number
              p_note: string
              p_outcome: string
              p_primary: string
              p_probe_required: boolean
              p_round: number
              p_session: string
            }
            Returns: number
          }
      csat_ec_submit_blind:
        | {
            Args: {
              p_contributing: string[]
              p_excluded: string[]
              p_item_no: number
              p_note: string
              p_outcome: string
              p_primary: string
              p_round: number
              p_session: string
            }
            Returns: number
          }
        | {
            Args: {
              p_boundary_keys: string[]
              p_candidates: string[]
              p_contributing: string[]
              p_excluded: string[]
              p_item_no: number
              p_note: string
              p_outcome: string
              p_primary: string
              p_probe_required: boolean
              p_round: number
              p_session: string
            }
            Returns: number
          }
      csat_ec_submit_verify: {
        Args: {
          p_claim: string
          p_note: string
          p_round: number
          p_verdict: string
        }
        Returns: number
      }
      csat_ec_taxonomy_seal: { Args: { p_version: string }; Returns: string }
      csat_ec_valid_process_evidence:
        | {
            Args: { p_item_no: number; p_session: string }
            Returns: {
              created_at: string
              id: string
              kind: string
              value: Json
            }[]
          }
        | {
            Args: { p_item_no: number; p_profile: string; p_session: string }
            Returns: {
              created_at: string
              id: string
              kind: string
              value: Json
            }[]
          }
      csat_goal_budget_valid: { Args: { p_budget: Json }; Returns: boolean }
      csat_is_hakpyeong_item: { Args: { p_item: string }; Returns: boolean }
      csat_item_answer_hash: { Args: { p_item: string }; Returns: string }
      csat_item_input_hash: { Args: { p_item: string }; Returns: string }
      csat_item_text_input_hash: { Args: { p_item: string }; Returns: string }
      csat_map_command: {
        Args: { p_action: string; p_actor: string; p_input: Json }
        Returns: Json
      }
      csat_map_goal_budget_set: {
        Args: {
          p_budget: Json
          p_client_key: string
          p_date: string
          p_exam: string
          p_expected_goal?: number
          p_grade: number
          p_score: number
          p_user: string
        }
        Returns: number
      }
      csat_map_goal_final_assessment_bind: {
        Args: {
          p_client_key: string
          p_date: string
          p_goal: number
          p_user: string
        }
        Returns: number
      }
      csat_map_goal_set: {
        Args: {
          p_client_key: string
          p_date: string
          p_exam: string
          p_grade: number
          p_score: number
          p_user: string
        }
        Returns: number
      }
      csat_map_seed: { Args: { p: Json }; Returns: Json }
      csat_publish_hakpyeong: {
        Args: { p_analyses: string[] }
        Returns: {
          analysis_id: string
          item_id: string
          ok: boolean
          reason: string
        }[]
      }
      csat_rereview_parent: {
        Args: { p_analyst_run: string; p_item: string; p_persona: string }
        Returns: string
      }
      csat_review_ledgers_import: {
        Args: { p_batches: Json; p_followups: Json }
        Returns: Json
      }
      csat_review_reveal: {
        Args: { p_run: string }
        Returns: {
          analysis: Json
          analysis_id: string
          answer: number
          answers: number[]
        }[]
      }
      csat_review_solve: {
        Args: { p_answer: number; p_note: string; p_run: string }
        Returns: undefined
      }
      csat_review_sources_overlap: {
        Args: { p_left: string; p_right: string }
        Returns: boolean
      }
      csat_review_visual_ack: {
        Args: {
          p_asset: string
          p_observation: string
          p_run: string
          p_sha256: string
        }
        Returns: undefined
      }
      csat_review_visual_bind_analysis: {
        Args: { p_analysis: string; p_input_hash: string }
        Returns: undefined
      }
      csat_review_visual_input: {
        Args: { p_run: string }
        Returns: {
          asset_id: string
          image_base64: string
          image_sha256: string
          input_hash: string
          item: Json
          pdf_page: number
          pdf_sha256: string
          units: Json
          units_hash: string
        }[]
      }
      csat_review_visual_register: {
        Args: {
          p_expected_asset?: string
          p_image_base64: string
          p_inspected_by: string
          p_inspection: string
          p_item: string
          p_pdf_page: number
          p_pdf_sha256: string
          p_source_hash: string
        }
        Returns: string
      }
      csat_source_eligibility_tally: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_by: string
          grade: string
          measured_at: string
          n: number
          v_level: number
        }[]
      }
      csat_source_input_fingerprint: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["library_articles"]["Row"],
            Database["public"]["Tables"]["library_articles"]["ComputedFields"]
          >
        }
        Returns: string
      }
      csat_source_inventory_live: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_by: Json
          first_get: string
          judged: number
          last_get: string
          legal_blocked: number
          levelled: number
          n: number
          raw_purpose: number
          source: string
          status: string
        }[]
      }
      csat_source_is_eligible: {
        Args: { p_article_id: string }
        Returns: boolean
      }
      csat_source_is_gradeable: {
        Args: { p_article_id: string }
        Returns: boolean
      }
      csat_source_live_rollup: {
        Args: Record<PropertyKey, never>
        Returns: {
          grade: string
          measured_max: string
          measured_min: string
          n: number
          policy_max: number
          policy_min: number
          source: string
          with_items: number
        }[]
      }
      csat_source_pipeline_live: {
        Args: Record<PropertyKey, never>
        Returns: {
          discard: number
          hold: number
          judged: number
          keep: number
          keep_pending: number
          last_get: string
          levelled: number
          pieces: number
          source: string
          total: number
          undecided: number
        }[]
      }
      csat_source_rollup: { Args: Record<PropertyKey, never>; Returns: Json }
      csat_source_snapshot_take: {
        Args: { p_by?: string }
        Returns: {
          duration_ms: number
          id: string
          payload: NonNullable<Json>
          rows_total: number
          taken_at: string
          taken_by: string
        }
        SetofOptions: {
          from: "*"
          to: "csat_source_snapshots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      csat_units_build_input: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          input_hash: string
          passage: string
          type_id: string
        }[]
      }
      csat_valid_review_personas: {
        Args: { p_analysis: string }
        Returns: string[]
      }
      csat_valid_review_personas_many: {
        Args: { p_analyses: string[] }
        Returns: {
          analysis_id: string
          personas: string[]
        }[]
      }
      csat_valid_review_personas_row: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["csat_item_analyses"]["Row"],
            Database["public"]["Tables"]["csat_item_analyses"]["ComputedFields"]
          >
        }
        Returns: string[]
      }
      curriculum_bands: {
        Args: { p_words: string[] }
        Returns: {
          csat: boolean
          curr_band: number
          via_derived: boolean
          word: string
        }[]
      }
      daitch_mokotoff: { Args: { "": string }; Returns: string[] }
      db_health_anomalies: {
        Args: { p_min_samples?: number; p_window_days?: number }
        Returns: {
          axis: string
          latest: number
          latest_at: string
          mad: number
          median_value: number
          metric: string
          pct_change: number
          prev: number
          robust_z: number
          samples: number
          subject: string
        }[]
      }
      db_health_checkpoint_diff: {
        Args: { p_label: string }
        Returns: {
          after_value: number
          axis: string
          before_value: number
          delta: number
          metric: string
          pct: number
          status: string
          subject: string
        }[]
      }
      db_health_live_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      db_health_run_action: {
        Args: {
          p_action: string
          p_actor?: string
          p_finding_id?: number
          p_reason?: string
          p_target?: string
        }
        Returns: Json
      }
      declare_reading_production_producer: {
        Args: { p_agent: string; p_group_id: string }
        Returns: undefined
      }
      decode_entities_in_stored_sentences: {
        Args: { p_book_id: string }
        Returns: {
          ghost_vocab_deleted: number
          lbv_sentences: number
          word_set_sentences: number
        }[]
      }
      decode_html_entities: { Args: { p_text: string }; Returns: string }
      decr_chunk_refs: { Args: { p_hashes: string[] }; Returns: undefined }
      deliver_chapter_vocab: {
        Args: { p_book_id: string; p_chapter_idx: number }
        Returns: {
          cefr_level: string
          chapter_word_count: number
          composite_score: number
          delivered_rank: number
          effective_v_level: number
          example_en: string
          level_source: string
          meaning_ko: string
          part_of_speech: string
          pool_size: number
          pronunciation: string
          reason: string
          source_sentence: string
          target_count: number
          v_level: number
          word: string
        }[]
      }
      derive_learner_stage: { Args: { p_user_id: string }; Returns: string }
      dict_authored_antonyms_apply: {
        Args: { p_mode?: string; p_run_id?: string; payload: Json }
        Returns: Json
      }
      dict_authored_antonyms_rollback: {
        Args: { p_run_id: string }
        Returns: Json
      }
      dict_authored_apply: { Args: { payload: Json }; Returns: Json }
      dict_authored_mnemonic_apply: {
        Args: { p_run_id?: string; payload: Json }
        Returns: Json
      }
      dict_authored_mnemonic_rollback: {
        Args: { p_run_id?: string }
        Returns: Json
      }
      dict_authored_rollback: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      dict_categorical_distributions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      dict_inflections_by_pos: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      dict_polysemy_count: { Args: Record<PropertyKey, never>; Returns: Json }
      dictation_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      dictation_recent_misses: {
        Args: { p_limit?: number }
        Returns: {
          accuracy: number
          attempted_at: string
          expected: string
          session_title: string
          target_words: string[]
        }[]
      }
      dictation_weakness: {
        Args: { p_days?: number }
        Returns: {
          hits: number
          sample_actual: string
          sample_expected: string
          tag: string
        }[]
      }
      dmetaphone: { Args: { "": string }; Returns: string }
      dmetaphone_alt: { Args: { "": string }; Returns: string }
      effective_confidence: { Args: { p_meta: Json }; Returns: number }
      en_derivational_bases: { Args: { p: string }; Returns: string[] }
      en_inflection_bases: { Args: { p: string }; Returns: string[] }
      en_negation_preserved: {
        Args: { p_headword: string; p_surface: string }
        Returns: boolean
      }
      en_spelling_variants: { Args: { p: string }; Returns: string[] }
      enqueue_curation_jobs: {
        Args: { p_book_ids: string[] }
        Returns: {
          queued: number
          skipped: number
        }[]
      }
      enqueue_quiz_jobs: {
        Args: { p_book_ids: string[] }
        Returns: {
          queued: number
          skipped: number
        }[]
      }
      enqueue_review_jobs: {
        Args: { p_book_ids: string[]; p_task_type: string }
        Returns: {
          queued: number
          skipped: number
        }[]
      }
      enqueue_topic_corpus_docs: {
        Args: { p_docs: Json; p_source_id: string }
        Returns: number
      }
      enrich_shared_dictionary: { Args: { p_words: Json }; Returns: number }
      enroll_library_book: { Args: { p_book_id: string }; Returns: string[] }
      extract_book_vocabulary_admin: {
        Args: { p_book_id: string; p_percentile?: number }
        Returns: {
          book_v_level: number
          cefr_level: string
          chapter_idx: number
          composite_score: number
          example_en: string
          frequency_in_chapter: number
          frequency_rank: number
          meaning_ko: string
          percentile_used: number
          pos: string
          rank: number
          score_breakdown: Json
          skill_level: number
          total_candidates: number
          v_level: number
          v_threshold: number
          word: string
          word_register: string
        }[]
      }
      extract_vocabulary_for_user: {
        Args: {
          p_level_strategy?: string
          p_user_id: string
          p_words: string[]
        }
        Returns: {
          auto_n: number
          cefr_level: string
          composite_score: number
          effective_user_v: number
          example_en: string
          frequency_rank: number
          gap: number
          level_source: string
          meaning_ko: string
          pos: string
          rank: number
          score_breakdown: Json
          skill_level: number
          text_v_level: number
          track_levels: Json
          user_v_level: number
          v_level: number
          word: string
        }[]
      }
      extract_vocabulary_for_user_v2: {
        Args: {
          p_level_strategy?: string
          p_limit?: number
          p_user_id: string
          p_words: string[]
        }
        Returns: {
          auto_n: number
          cefr_level: string
          composite_score: number
          effective_user_v: number
          example_en: string
          frequency_rank: number
          gap: number
          level_source: string
          match_layer: number
          matched_via_surface: string
          meaning_ko: string
          pos: string
          rank: number
          score_breakdown: Json
          skill_level: number
          text_v_level: number
          total_candidates: number
          track_levels: Json
          user_v_level: number
          v_level: number
          v_threshold: number
          word: string
        }[]
      }
      factory_dcp_admit: {
        Args: { p_body: Json; p_request_key: string }
        Returns: Json
      }
      factory_dcp_attempt: {
        Args: { p_answer: Json; p_delivery: string; p_mutation: string }
        Returns: Json
      }
      factory_dcp_deliveries: { Args: { p_template: string }; Returns: Json }
      factory_dcp_delivery_state: {
        Args: { p_delivery: string }
        Returns: string
      }
      factory_dcp_learning_current: {
        Args: { p_order: string }
        Returns: boolean
      }
      factory_dcp_open: { Args: { p_delivery: string }; Returns: Json }
      factory_dcp_qualify: {
        Args: { p_args: Json; p_dcp_item: string }
        Returns: string
      }
      factory_lineage_actor: {
        Args: { p_actor: string; p_write: boolean }
        Returns: boolean
      }
      factory_lineage_canonical: {
        Args: { depth?: number; v: Json }
        Returns: string
      }
      factory_lineage_personal_current: {
        Args: { p_order: string }
        Returns: boolean
      }
      factory_lineage_read: {
        Args: { p_actor: string; p_user: string; p_workspace: string }
        Returns: Json
      }
      factory_lineage_replay: {
        Args: {
          p_action: string
          p_actor: string
          p_body: Json
          p_request: string
        }
        Returns: string
      }
      factory_lineage_snapshot: { Args: { p_order: string }; Returns: Json }
      factory_lineage_spec: {
        Args: { p_definition: string; p_line: Json }
        Returns: Json
      }
      factory_order_link_product: {
        Args: {
          p_actor: string
          p_hash: string
          p_id: string
          p_order: string
          p_quantity: number
          p_reason: string
          p_request: string
          p_revision: number
          p_signature: string
        }
        Returns: string
      }
      factory_order_open: {
        Args: {
          p_line: string
          p_quantity: number
          p_reason: string
          p_request_key: string
        }
        Returns: string
      }
      factory_order_transition: {
        Args: {
          p_expected: string
          p_order: string
          p_qualification: string
          p_reason: string
          p_request_key: string
          p_run_id: string
          p_to: string
        }
        Returns: number
      }
      factory_product_order_is_current: {
        Args: { p_id: string; p_revision: number }
        Returns: boolean
      }
      factory_product_order_register: {
        Args: {
          p_actor: string
          p_canonical: string
          p_hash: string
          p_quantity: number
          p_reason: string
          p_request: string
          p_spec: Json
        }
        Returns: string
      }
      factory_product_order_withdraw: {
        Args: {
          p_actor: string
          p_hash: string
          p_id: string
          p_reason: string
          p_request: string
          p_revision: number
        }
        Returns: string
      }
      fill_lbv_resolution: {
        Args: { p_book_id?: string; p_only_new?: boolean }
        Returns: number
      }
      finalize_reading_production_snapshot: {
        Args: {
          p_output_hash: string
          p_snapshot_hash: string
          p_snapshot_id: string
        }
        Returns: Json
      }
      find_derivational_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          base: string
          base_cefr: string
          base_meaning: string
          base_pos: string
          base_v_level: number
          books_seen: number
          suffix: string
          total_occurrence: number
          variant: string
        }[]
      }
      find_unbound_book_lemmas: {
        Args: { p_book_id: string; p_limit?: number }
        Returns: {
          archaic_class: string
          book_occurrences: number
          cluster_base: string
          deriv_base: string
          dict_classified_by: string
          dict_meaning_ko: string
          dict_v_level: number
          inflection_base: string
          lemma: string
          reason: string
          resolved_lang: string
          resolved_via: string
          variant_hit: string
        }[]
      }
      find_unmatched_lemmas: {
        Args: { p_words: string[] }
        Returns: {
          lemma: string
        }[]
      }
      fit_trial_abandon: { Args: { p_head_hash: string }; Returns: Json }
      fit_trial_claim: {
        Args: {
          p_consent_scope: string
          p_consent_version: string
          p_pending_hash: string
          p_user: string
        }
        Returns: Json
      }
      fit_trial_decline: {
        Args: { p_pending_hash: string; p_user: string }
        Returns: Json
      }
      fit_trial_freeze: {
        Args: { p_chain: string; p_reason: string }
        Returns: undefined
      }
      fit_trial_pending_summary: {
        Args: { p_pending_hash: string; p_user: string }
        Returns: Json
      }
      fit_trial_prepare: {
        Args: { p_head_hash: string; p_pending_hash: string; p_user: string }
        Returns: Json
      }
      fit_trial_record: {
        Args: {
          p_choice: number
          p_correct: boolean
          p_goal_selected: boolean
          p_head_hash: string
          p_new_head_hash: string
        }
        Returns: Json
      }
      fit_trial_result: { Args: { p_user: string }; Returns: Json }
      fit_trial_summary: {
        Args: { p_chain: string; p_expires: string }
        Returns: Json
      }
      fit_trial_withdraw: {
        Args: { p_link: string; p_user: string }
        Returns: Json
      }
      fix_chapter_html_entities: {
        Args: { p_book_id: string }
        Returns: {
          chapter_idx: number
          entities: number
          new_len: number
          old_len: number
        }[]
      }
      fq_axes_valid: { Args: { p: Json }; Returns: boolean }
      fq_role_ok: { Args: { p: Json; p_role: string }; Returns: boolean }
      funnel_summary: {
        Args: { p_days?: number }
        Returns: {
          event: string
          events: number
          subjects: number
        }[]
      }
      game_leaderboard: {
        Args: { p_limit?: number; p_module: string; p_period?: string }
        Returns: {
          best_accuracy: number
          best_score: number
          is_me: boolean
          label: string
          last_played: string
          player_count: number
          plays: number
          rank: number
        }[]
      }
      game_rank_alias: { Args: { p_user_id: string }; Returns: string }
      game_rank_summary: {
        Args: { p_period?: string }
        Returns: {
          best_score: number
          module: string
          my_rank: number
          percentile: number
          player_count: number
          plays: number
        }[]
      }
      game_rank_window: { Args: { p_period: string }; Returns: string }
      get_article_practice_receipt: {
        Args: { p_attempt_id: string }
        Returns: Json
      }
      get_category_path: { Args: { cat_id: string }; Returns: string[] }
      get_chapter_content: { Args: { p_text_id: string }; Returns: string }
      get_judgment_sample: {
        Args: {
          p_chapter_idx?: number
          p_source_id: string
          p_source_kind: string
        }
        Returns: {
          first_sentence: string
          lemma: string
          meaning_ko: string
          pos: string
          v_level: number
          word: string
        }[]
      }
      get_lcp_config: {
        Args: Record<PropertyKey, never>
        Returns: {
          internal_token: string
          vercel_base_url: string
        }[]
      }
      grade_dcp_item: {
        Args: { p_answer: Json; p_item_id: string }
        Returns: Json
      }
      incr_chunk_refs: { Args: { p_hashes: string[] }; Returns: undefined }
      infer_form_pos: {
        Args: { p_base: string; p_surface: string }
        Returns: string
      }
      ingest_topic_corpus_doc: {
        Args: {
          p_content_hash: string
          p_counts: Json
          p_external_id: string
          p_proper_nouns?: string[]
          p_published_at?: string
          p_running_words?: number
          p_source_id: string
          p_speaker?: string
          p_title?: string
          p_truncated?: number
          p_url: string
        }
        Returns: Json
      }
      insert_book_analysis: {
        Args: { p_book_id: string; p_chapters: Json; p_words: Json }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_or_curator: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_class_member: {
        Args: { p_class_id: string; p_uid: string }
        Returns: boolean
      }
      is_class_teacher: {
        Args: { p_class_id: string; p_uid: string }
        Returns: boolean
      }
      is_quoted_foreign_citation: {
        Args: { p_sentence: string; p_word: string }
        Returns: boolean
      }
      is_valid_assignment_words: { Args: { p_words: Json }; Returns: boolean }
      join_class_by_code: { Args: { p_code: string }; Returns: string }
      js_canonical_json: { Args: { p: Json }; Returns: string }
      knowledge_grade_rank: { Args: { g: string }; Returns: number }
      knowledge_import_claim: {
        Args: { p_evidence: Json; p_item: Json }
        Returns: string
      }
      knowledge_trial_sample_state: {
        Args: { p_trial: string }
        Returns: {
          post_n: number
          pre_n: number
          signature: string
        }[]
      }
      learner_workspace_plan_commit: {
        Args: {
          p_as_of: string
          p_canon: string
          p_client_key: string
          p_expected_version: number
          p_goal_version: number
          p_note: string
          p_plan: Json
          p_reason: string
          p_restore_of: number
          p_template: string
          p_template_tasks: string[]
          p_user: string
        }
        Returns: {
          plan_version: number
          reused: boolean
          workspace_id: string
        }[]
      }
      learning_attempt_independence: {
        Args: { p_attempt_id: number }
        Returns: string
      }
      learning_attempt_record: {
        Args: {
          p_activity: string
          p_answered_at?: string
          p_application_id?: string
          p_content_hash: string
          p_help_level: string
          p_is_correct: boolean
          p_item_ref: string
          p_mutation: string
          p_phase: string
          p_response: Json
          p_sec: number
          p_session_id: string
          p_synthetic: boolean
          p_task_key: string
          p_trial_id?: string
          p_user: string
        }
        Returns: {
          attempt_id: number
          outcome: string
        }[]
      }
      learning_attempt_submit: {
        Args: {
          p_activity: string
          p_answered_at: string
          p_application_id: string
          p_client_session_id: string
          p_content_hash: string
          p_help_level: string
          p_is_correct: boolean
          p_item_ref: string
          p_mutation: string
          p_phase: string
          p_response: Json
          p_reveal_mutation: string
          p_sec: number
          p_synthetic: boolean
          p_task_key: string
          p_trial_id?: string
          p_user: string
        }
        Returns: {
          attempt_id: number
          outcome: string
          session_id: string
        }[]
      }
      learning_exposure_record: {
        Args: {
          p_analysis_version: number
          p_client_exposure_id: string
          p_cue_id: string
          p_item_ref: string
          p_kind: string
          p_lecture_digest: string
          p_lecture_version: number
          p_occurred_at: string
          p_source: string
          p_synthetic?: boolean
          p_user: string
        }
        Returns: number
      }
      learning_mutation_claim: {
        Args: {
          p_kind: string
          p_mutation: string
          p_payload: Json
          p_target: string
          p_user: string
        }
        Returns: string
      }
      learning_session_apply: {
        Args: {
          p_activity: string
          p_application_id?: string
          p_at: string
          p_client_session_id: string
          p_deleted?: boolean
          p_explanation_viewed_at?: string
          p_help_level: string
          p_item_ref: string
          p_mutation: string
          p_phase: string
          p_review_at?: string
          p_stage: string
          p_step: number
          p_steps: number
          p_synthetic?: boolean
          p_task_key?: string
          p_trial_id?: string
          p_user: string
        }
        Returns: {
          outcome: string
          session_id: string
        }[]
      }
      library_seed_dedup_key: {
        Args: { p_author: string; p_title: string }
        Returns: string
      }
      list_book_chapter_quiz_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          book_id: string
          book_title: string
          book_v_level: number
          chapter_idx: number
          chapter_title: string
          question_count: number
        }[]
      }
      list_book_support_vocab: {
        Args: { p_book_id: string; p_limit?: number }
        Returns: {
          first_sentence: string
          meaning_ko: string
          occurrences: number
          word: string
        }[]
      }
      list_pd_comic_shelf: {
        Args: Record<PropertyKey, never>
        Returns: {
          cover_url: string
          issues_published: number
          kind: string
          kind_blurb: string
          kind_label: string
          kind_learner_note: string
          kind_sort: number
          panels_total: number
          publisher: string
          series_blurb: string
          series_key: string
          series_title: string
          year_from: number
          year_to: number
        }[]
      }
      list_pd_comics: {
        Args: { p_series_key?: string }
        Returns: {
          cover_url: string
          id: string
          issue_no: number
          kind: string
          kind_label: string
          library_book_id: string
          panels_total: number
          published_year: number
          series_key: string
          series_title: string
          slug: string
          title: string
          v_level: number
        }[]
      }
      lookup_lexicon_clean: {
        Args: { p_surface: string }
        Returns: {
          found: boolean
          gloss_en: string
          gloss_source: string
          ipa: string
          ko_source: string
          meaning_ko: string
          pos: string
          resolved_word: string
          surface: string
        }[]
      }
      lookup_word_meaning: {
        Args: { p_surface: string }
        Returns: {
          cefr_level: string
          example_en: string
          found: boolean
          gloss_en: string
          lang: string
          match_via: string
          meaning_ko: string
          pos: string
          resolved_word: string
          surface: string
          v_level: number
          word_register: string
        }[]
      }
      maintain_reference_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          analyzed_at: string
          live_tuples: number
          table_name: string
        }[]
      }
      methodology_import: {
        Args: { p_actor: string; p_bundle: Json; p_parent?: string }
        Returns: Json
      }
      methodology_read: { Args: { p_id?: string }; Returns: Json }
      own_topics_apply: { Args: { payload: Json }; Returns: Json }
      peek_class_by_code: {
        Args: { p_code: string }
        Returns: {
          class_name: string
          member_count: number
        }[]
      }
      pg_relpages:
        | {
            Args: { relname: unknown }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pg_relpages(relname => text), public.pg_relpages(relname => regclass). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { relname: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pg_relpages(relname => text), public.pg_relpages(relname => regclass). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      pgmq_archive: {
        Args: { p_msg_id: number; p_queue_name: string }
        Returns: boolean
      }
      pgstatginindex: {
        Args: { relname: unknown }
        Returns: Record<string, unknown>
      }
      pgstathashindex: {
        Args: { relname: unknown }
        Returns: Record<string, unknown>
      }
      pgstatindex:
        | {
            Args: { relname: unknown }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgstatindex(relname => text), public.pgstatindex(relname => regclass). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { relname: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgstatindex(relname => text), public.pgstatindex(relname => regclass). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      pgstattuple:
        | { Args: { relname: string }; Returns: Record<string, unknown> }
        | { Args: { reloid: unknown }; Returns: Record<string, unknown> }
      pgstattuple_approx: {
        Args: { reloid: unknown }
        Returns: Record<string, unknown>
      }
      prescribe_today: {
        Args: { p_user_id: string; p_v_levels?: number[] }
        Returns: Json
      }
      process_library_pipeline_batch: {
        Args: { p_batch_size?: number }
        Returns: number
      }
      promote_reading_adaptation: { Args: { p_request: Json }; Returns: Json }
      prune_article_vocab_sentences: {
        Args: { p_limit?: number }
        Returns: {
          pruned: number
          scanned: number
        }[]
      }
      publish_article_word_set: {
        Args: { p_article_id: string; p_cap?: number }
        Returns: string
      }
      publish_book_word_sets: {
        Args: { p_book_id: string; p_cap?: number }
        Returns: {
          chapter_idx: number
          set_id: string
          word_count: number
        }[]
      }
      publish_reading_production_artifact: {
        Args: { p_html: string; p_snapshot_hash: string; p_snapshot_id: string }
        Returns: Json
      }
      purge_ghost_vocab: { Args: { p_book_id?: string }; Returns: number }
      queue_seed_catalog_for_curation: {
        Args: {
          p_limit?: number
          p_not_imported_only?: boolean
          p_source?: string
        }
        Returns: {
          queued: number
          total_pending: number
          total_queued: number
        }[]
      }
      quiz_target_per_chapter: { Args: { p_v_level: number }; Returns: number }
      r5_exposure_key: {
        Args: { p_kind: string; p_ref: string }
        Returns: string
      }
      read_reading_order_production_trace: {
        Args: { p_order_id: string }
        Returns: Json
      }
      readable_from_cov: {
        Args: { p_cov: Json; p_threshold: number }
        Returns: number
      }
      reading_goal_append: {
        Args: {
          p_action: string
          p_expected_previous_revision: number
          p_goal_id: string
          p_request_key: string
          p_template_id: string
          p_template_version: number
        }
        Returns: Json
      }
      reading_goal_load: { Args: Record<PropertyKey, never>; Returns: Json }
      reading_goal_revision_json: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["reading_goal_revision"]["Row"],
            Database["public"]["Tables"]["reading_goal_revision"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      reading_goal_status_by_request_key: {
        Args: { p_request_key: string }
        Returns: Json
      }
      recommend_word_sets_for_user: {
        Args: { p_interests?: string[]; p_user_id: string }
        Returns: {
          category: string
          cover_emoji: string
          priority: number
          reason: string
          recommendation_type: string
          set_id: string
          slug: string
          title: string
          word_count: number
        }[]
      }
      record_db_health_checkpoint: {
        Args: { p_label: string; p_note?: string; p_phase: string }
        Returns: string
      }
      record_funnel_event: {
        Args: {
          p_client_event_id?: string
          p_event: string
          p_meta?: Json
          p_surface?: string
        }
        Returns: number
      }
      record_pending_words: {
        Args: { p_lemmas: string[]; p_text_id?: string; p_user_id: string }
        Returns: number
      }
      refresh_lemma_dominant_pos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_textbook_shelf_stats: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_user_known_word_count: {
        Args: { p_user_id: string }
        Returns: number
      }
      regenerate_auto_curated_set: {
        Args: { p_set_id: string }
        Returns: number
      }
      regexp_quote: { Args: { p: string }; Returns: string }
      register_reading_product_order: {
        Args: {
          p_order_hash: string
          p_order_id: string
          p_order_revision: number
        }
        Returns: undefined
      }
      register_reading_production_agent_reviewer: {
        Args: { p_agent: string; p_public_key: string }
        Returns: string
      }
      register_reading_production_group: {
        Args: {
          p_evidence_document: Json
          p_group_document: Json
          p_group_id: string
          p_group_revision: number
          p_sections: Json
        }
        Returns: Json
      }
      register_reading_production_volume: {
        Args: {
          p_orders: Json
          p_sections: Json
          p_volume_id: string
          p_volume_revision: number
        }
        Returns: Json
      }
      register_reading_promotion_authority: {
        Args: {
          p_benchmark_snapshot_hash: string
          p_benchmark_version: string
          p_generation: number
          p_revoked_certificate_hashes: string[]
          p_revoked_eligibility_hashes: string[]
          p_trust_policy_hash: string
          p_valid_until: string
        }
        Returns: undefined
      }
      release_topic_corpus_claim: {
        Args: { p_error?: string; p_id: string; p_status: string }
        Returns: undefined
      }
      repair_vocab_first_sentences: {
        Args: { p_rows: Json; p_table: string }
        Returns: number
      }
      republish_article_word_set: {
        Args: { p_article_id: string; p_cap?: number }
        Returns: number
      }
      republish_book_word_sets: {
        Args: { p_book_id: string; p_cap?: number }
        Returns: number
      }
      resolve_dict_headword: { Args: { p_surface: string }; Returns: string }
      run_content_quality_gate_details: {
        Args: { p_id: string; p_scope: string }
        Returns: {
          extra: Json
          fix_hint: string
          invariant: string
          issue: string
          meaning_shown: string
          word: string
        }[]
      }
      run_content_quality_gates: {
        Args: { p_id?: string; p_scope?: string }
        Returns: {
          detail: Json
          fail_count: number
          invariant: string
          pipeline: string
          severity: string
          verdict: string
        }[]
      }
      save_extraction_judgment: {
        Args: {
          p_chapter_idx: number
          p_mode?: string
          p_pair_wins?: boolean
          p_pair_word?: string
          p_source_id: string
          p_source_kind: string
          p_verdict: string
          p_word: string
        }
        Returns: {
          in_cap: boolean
          sort_order_at: number
        }[]
      }
      select_article_vocab: {
        Args: { p_article_id: string }
        Returns: {
          cefr_level: string
          composite_score: number
          example_en: string
          first_sentence: string
          frequency_in_article: number
          frequency_rank: number
          lemma: string
          meaning_ko: string
          pos: string
          skill_level: number
          sort_order: number
          v_level: number
          word: string
          word_register: string
        }[]
      }
      select_book_chapter_coverage: {
        Args: { p_book_id: string; p_chapter_idx?: number }
        Returns: {
          chapter_idx: number
          first_sentence: string
          frequency_in_chapter: number
          frequency_rank: number
          gloss_en: string
          meaning_ko: string
          pos: string
          word: string
        }[]
      }
      select_book_chapter_quiz: {
        Args: { p_book_id: string; p_chapter_idx: number }
        Returns: {
          correct_index: number
          id: string
          options: Json
          q_order: number
          question: string
          question_ko: string
          source_sentence_idx: number
          source_snippet: string
          type: string
        }[]
      }
      select_book_chapter_quiz_public: {
        Args: { p_book_id: string; p_chapter_idx: number }
        Returns: {
          id: string
          options: Json
          q_order: number
          question: string
          question_ko: string
          type: string
        }[]
      }
      select_book_chapter_vocab: {
        Args: { p_book_id: string }
        Returns: {
          cefr_level: string
          chapter_idx: number
          composite_score: number
          example_en: string
          first_sentence: string
          frequency_in_chapter: number
          frequency_rank: number
          lemma: string
          library_book_vocabulary_id: string
          meaning_ko: string
          pos: string
          skill_level: number
          sort_order: number
          v_level: number
          word: string
          word_register: string
        }[]
      }
      select_coverage_for_words: {
        Args: { p_words: string[] }
        Returns: {
          frequency_rank: number
          gloss_en: string
          matched_surface: string
          meaning_ko: string
          pos: string
          word: string
        }[]
      }
      select_pd_comic: {
        Args: { p_slug: string }
        Returns: {
          bubbles: Json
          image_url: string
          panel_order: number
          source_page_no: number
          target_vocab: string[]
        }[]
      }
      select_pd_comic_info: {
        Args: { p_slug: string }
        Returns: {
          bubble_count: number
          cover_url: string
          issue_no: number
          kind: string
          kind_blurb: string
          kind_label: string
          kind_learner_note: string
          library_book_id: string
          panels_total: number
          pd_basis: string
          published_at: string
          published_year: number
          publisher: string
          series_blurb: string
          series_issues_published: number
          series_key: string
          series_title: string
          slug: string
          source_archive: string
          source_url: string
          title: string
          v_level: number
        }[]
      }
      select_pd_comic_provenance: {
        Args: { p_slug: string }
        Returns: {
          issue_no: number
          pd_basis: string
          published_year: number
          series_title: string
          source_adapter: string
          source_url: string
          title: string
        }[]
      }
      serve_reading_production_artifact: {
        Args: { p_snapshot_id: string }
        Returns: Json
      }
      serve_reading_production_volume: {
        Args: { p_volume_id: string }
        Returns: Json
      }
      set_word_familiarity: {
        Args: { p_lemma: string; p_v_level?: number; p_verdict: string }
        Returns: undefined
      }
      shared_words_authored_sync: { Args: { p_limit?: number }; Returns: Json }
      shared_words_authored_sync_rollback: {
        Args: { p_limit?: number }
        Returns: Json
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      soundex: { Args: { "": string }; Returns: string }
      source_lesson_check: { Args: { p_delivery: string }; Returns: string }
      source_lesson_fact_state: {
        Args: { p_delivery: string; p_user: string }
        Returns: string
      }
      source_lesson_progress: {
        Args: { p_delivery: string; p_lesson_sha: string }
        Returns: Json
      }
      source_lesson_reflect: {
        Args: {
          p_attempt: string
          p_body: Json
          p_delivery?: string
          p_lesson_sha: string
          p_mutation: string
        }
        Returns: Json
      }
      source_lesson_repair_receipts: {
        Args: { p_as_of: string; p_user: string }
        Returns: Json
      }
      source_reject_codes_valid: { Args: { p: Json }; Returns: boolean }
      source_seed_skeleton_valid: { Args: { p: Json }; Returns: boolean }
      source_seed_terms_valid: { Args: { p: string[] }; Returns: boolean }
      source_slot_order_should_stop: {
        Args: { p_progress: Json; p_stop_rule: Json }
        Returns: boolean
      }
      source_slot_type_of: { Args: { p_as_type: string }; Returns: string }
      stage_book_dict_candidates: {
        Args: { p_book_id: string }
        Returns: {
          already_addable: number
          book_pending_remaining: number
          staged: number
        }[]
      }
      store_content_chunk: { Args: { p_content: string }; Returns: string }
      story_admin_get_bundle: {
        Args: { p_edition_version_id: string }
        Returns: Json
      }
      story_admin_list_slots: {
        Args: Record<PropertyKey, never>
        Returns: {
          coverage: string
          edition_key: string
          kind: string
          latest_version_id: string
          live_release_key: string
          policy_id: string
          qualifying_review_count: number
          review_count: number
          slot_id: string
          source_id: string
          version_count: number
          withdrawn_release_count: number
          work_key: string
        }[]
      }
      story_admin_measurement: { Args: { p_version_id: string }; Returns: Json }
      story_admin_publish: {
        Args: { p_edition_version_id: string }
        Returns: {
          release_id: string
          release_key: string
        }[]
      }
      story_admin_record_rights: {
        Args: {
          p_asset: string
          p_basis: string
          p_evidence_ref: string
          p_source_id: string
          p_status: string
        }
        Returns: string
      }
      story_admin_register_policy: {
        Args: { p_policy: Json; p_source_id: string }
        Returns: {
          created: boolean
          edition_key: string
          policy_id: string
          policy_sha256: string
          slot_id: string
          target_sha256: string
        }[]
      }
      story_admin_register_source: {
        Args: { p_snapshot: Json }
        Returns: {
          created: boolean
          identity_sha256: string
          source_id: string
          text_sha256: string
        }[]
      }
      story_admin_series: { Args: Record<PropertyKey, never>; Returns: Json }
      story_admin_set_series: {
        Args: {
          p_position: number
          p_release_key: string
          p_series_key: string
          p_title: string
        }
        Returns: Json
      }
      story_admin_store_measurement: {
        Args: { p_report: Json; p_version_id: string }
        Returns: Json
      }
      story_admin_submit_edition: {
        Args: { p_artifact: Json; p_slot_id: string }
        Returns: {
          activities_sha256: string
          created: boolean
          edition_sha256: string
          edition_version_id: string
        }[]
      }
      story_admin_submit_review: {
        Args: { p_edition_version_id: string; p_review: Json }
        Returns: {
          created: boolean
          qualifies: boolean
          review_id: string
          review_sha256: string
        }[]
      }
      story_admin_withdraw: {
        Args: { p_reason: string; p_release_key: string }
        Returns: {
          changed: boolean
          release_key: string
          withdrawn_at: string
        }[]
      }
      story_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          completion_label: string
          coverage: string
          edition_key: string
          hook_text: string
          kind: string
          published_at: string
          release_key: string
          target_cefr: string
          title: string
          unit_count: number
          work_key: string
        }[]
      }
      story_complete_unit: {
        Args: { p_release_key: string; p_unit_index: number }
        Returns: {
          completed: boolean
          completed_unit_count: number
          completion_label: string
          release_key: string
          unit_count: number
          unit_index: number
        }[]
      }
      story_discovery: { Args: Record<PropertyKey, never>; Returns: Json }
      story_my_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          completed_at: string
          completed_unit_count: number
          completion_label: string
          counts_as_original_text_completion: boolean
          counts_as_work_completion: boolean
          edition_key: string
          furthest_unit_index: number
          last_unit_index: number
          release_available: boolean
          release_key: string
          unit_count: number
          work_key: string
        }[]
      }
      story_preview_unit: {
        Args: { p_release_key: string; p_unit_index?: number }
        Returns: Json
      }
      story_read_unit: {
        Args: { p_release_key: string; p_unit_index: number }
        Returns: {
          release_key: string
          unit_count: number
          unit_index: number
          unit_text: string
          unit_title: string
        }[]
      }
      story_reader_context: {
        Args: { p_release_key: string; p_unit_index: number }
        Returns: Json
      }
      story_reading_totals: { Args: Record<PropertyKey, never>; Returns: Json }
      story_record_position: {
        Args: { p_release_key: string; p_unit_index: number }
        Returns: {
          completed: boolean
          completed_unit_count: number
          furthest_unit_index: number
          last_unit_index: number
          release_key: string
          unit_count: number
        }[]
      }
      story_release_extras: { Args: { p_release_key: string }; Returns: Json }
      story_release_guidance: {
        Args: { p_release_key?: string }
        Returns: {
          background_load: string
          cautions: Json
          cognitive_demand: string
          release_key: string
          target_cefr: string
        }[]
      }
      story_service_attest_validation: {
        Args: { p_attestation: Json; p_edition_version_id: string }
        Returns: {
          attestation_id: string
          binding_sha256: string
          created: boolean
        }[]
      }
      story_service_validation_input: {
        Args: { p_edition_version_id: string }
        Returns: Json
      }
      story_unit_activity: {
        Args: {
          p_activity_id: string
          p_choice?: string
          p_release_key: string
        }
        Returns: Json
      }
      story_unit_context_notes: {
        Args: { p_release_key: string; p_unit_index: number }
        Returns: Json
      }
      story_unit_reading_supports: {
        Args: { p_release_key: string; p_unit_index: number }
        Returns: Json
      }
      submit_article_practice: {
        Args: {
          p_article_id: string
          p_choice: number
          p_item_id: string
          p_text_id: string
        }
        Returns: Json
      }
      submit_article_practice_receipted: {
        Args: {
          p_article_id: string
          p_choice: number
          p_item_id: string
          p_presented: Json
          p_text_id: string
        }
        Returns: Json
      }
      submit_article_practice_with_goal: {
        Args: {
          p_article_id: string
          p_choice: number
          p_goal_id: string
          p_goal_revision: number
          p_item_id: string
          p_text_id: string
        }
        Returns: Json
      }
      submit_article_practice_with_goal_receipted: {
        Args: {
          p_article_id: string
          p_choice: number
          p_goal_id: string
          p_goal_revision: number
          p_item_id: string
          p_presented: Json
          p_text_id: string
        }
        Returns: Json
      }
      submit_book_chapter_quiz_answer: {
        Args: {
          p_book_id: string
          p_chapter_idx: number
          p_question_id: string
          p_selected_index: number
        }
        Returns: {
          correct: boolean
          correct_index: number
          id: string
          source_snippet: string
        }[]
      }
      subscribe_article_word_set: {
        Args: { p_article_id: string }
        Returns: undefined
      }
      supply_annotation_matches: {
        Args: { p_qualification: string }
        Returns: boolean
      }
      supply_annotation_matches_i2: {
        Args: { p_qualification: string }
        Returns: boolean
      }
      supply_artifact_revision: {
        Args: { p_kind: string; p_ref: string }
        Returns: string
      }
      supply_artifact_revision_i1: {
        Args: { p_kind: string; p_ref: string }
        Returns: string
      }
      supply_artifact_revision_pre_dcp_admission: {
        Args: { p_kind: string; p_ref: string }
        Returns: string
      }
      supply_dcp_source_policy_ok: {
        Args: { p_qualification: string }
        Returns: boolean
      }
      supply_delivery_valid: { Args: { p_delivery: string }; Returns: boolean }
      supply_delivery_valid_i1: {
        Args: { p_delivery: string }
        Returns: boolean
      }
      supply_delivery_valid_i2: {
        Args: { p_delivery: string }
        Returns: boolean
      }
      supply_human_decisions_ok: {
        Args: { p_qualification: string }
        Returns: boolean
      }
      supply_human_decisions_ok_human: {
        Args: { p_qualification: string }
        Returns: boolean
      }
      supply_learner_exposure: {
        Args: { p_kind: string; p_ref: string; p_uid: string }
        Returns: string
      }
      supply_learner_exposure_i1: {
        Args: { p_kind: string; p_ref: string; p_uid: string }
        Returns: string
      }
      surface_variants: { Args: { s: string }; Returns: string[] }
      sync_published_set_examples: {
        Args: { p_set_id?: string }
        Returns: number
      }
      text_soundex: { Args: { "": string }; Returns: string }
      textbook_curriculum_vocab_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          list_tag: string
          word_count: number
        }[]
      }
      textbook_practice_items: {
        Args: { p_limit?: number; p_v_level: number }
        Returns: {
          id: string
          paragraph_idx: number
          payload: Json
          ref_title: string
          type: string
        }[]
      }
      textbook_shelf_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          explained_count: number
          item_count: number
          item_type: string
          v_level: number
        }[]
      }
      textbook_shelf_refreshed_at: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      textbook_shelf_sources: {
        Args: Record<PropertyKey, never>
        Returns: {
          item_count: number
          source_family: string
          v_level: number
        }[]
      }
      textfit_resolve_levels: {
        Args: { p_words: string[] }
        Returns: {
          headword: string
          surface: string
          v_level: number
        }[]
      }
      textfit_resolve_levels_public: {
        Args: { p_words: string[] }
        Returns: {
          headword: string
          surface: string
          v_level: number
        }[]
      }
      topic_corpus_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_id: string
          claimed: number
          distinct_words: number
          docs: number
          done: number
          failed: number
          gap_words: number
          is_active: boolean
          label_en: string
          label_ko: string
          last_harvest: string
          license: string
          promoted: number
          queued: number
          running_words: number
          source_id: string
        }[]
      }
      unenroll_library_book: {
        Args: { p_book_id: string }
        Returns: {
          subs_deleted: number
          texts_deleted: number
          vocabs_deleted: number
        }[]
      }
      unresolved_dict_words: { Args: { p_words: string[] }; Returns: string[] }
      update_pending_word_status: {
        Args: { p_admin_note?: string; p_id: string; p_status: string }
        Returns: {
          admin_note: string | null
          context_snippet: string | null
          created_at: string | null
          doc_freq: number
          encounter_count: number
          id: string
          lemma: string
          resolved_at: string | null
          status: string
          surface: string | null
          text_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pending_words"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_user_v_level: {
        Args: {
          p_confidence: number
          p_diagnostic_id?: string
          p_new_level: number
          p_reason: string
          p_source: string
          p_trigger_details?: Json
          p_triggered_by?: string
          p_user_id: string
        }
        Returns: string
      }
      upsert_db_health_finding: {
        Args: {
          p_axis: string
          p_detail: string
          p_evidence?: Json
          p_fingerprint: string
          p_severity: string
          p_suggested_sql?: string
          p_title: string
        }
        Returns: number
      }
      user_v_level_is_diagnosed: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      validate_axis_level_entry: {
        Args: { p_axis_id: string; p_axis_type: string; p_level: number }
        Returns: boolean
      }
      vcb_publish_commit: {
        Args: {
          p_category: string
          p_published_by?: string
          p_run_id: number
          p_slug: string
          p_source_attributions: Json
          p_title: string
          p_version: number
          p_words: Json
        }
        Returns: Json
      }
      video_eval_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          clean: number
          evaluated: number
          failing: number
          incomplete: number
          last_at: string
          total: number
        }[]
      }
      video_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      video_job_advance: {
        Args: {
          p_error?: string
          p_kind: string
          p_metrics?: Json
          p_stage: string
          p_video_id: string
        }
        Returns: {
          bytes: number | null
          captions: boolean | null
          created_at: string
          error: string | null
          eval_at: string | null
          eval_axes: Json | null
          eval_fail: number | null
          eval_pass: number | null
          eval_unknown: number | null
          formats_rendered: number | null
          id: string
          kind: string
          note: string | null
          packaged_at: string | null
          published_at: string | null
          rendered_at: string | null
          scenes: number | null
          seconds: number | null
          stage: string
          stage_before_fail: string | null
          thumb: boolean | null
          updated_at: string
          video_id: string
          voice_clips: number | null
          voiced_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_job_evaluate: {
        Args: {
          p_axes: Json
          p_fail: number
          p_pass: number
          p_unknown: number
          p_video_id: string
        }
        Returns: {
          bytes: number | null
          captions: boolean | null
          created_at: string
          error: string | null
          eval_at: string | null
          eval_axes: Json | null
          eval_fail: number | null
          eval_pass: number | null
          eval_unknown: number | null
          formats_rendered: number | null
          id: string
          kind: string
          note: string | null
          packaged_at: string | null
          published_at: string | null
          rendered_at: string | null
          scenes: number | null
          seconds: number | null
          stage: string
          stage_before_fail: string | null
          thumb: boolean | null
          updated_at: string
          video_id: string
          voice_clips: number | null
          voiced_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_job_restart: {
        Args: { p_kind: string; p_video_id: string }
        Returns: {
          bytes: number | null
          captions: boolean | null
          created_at: string
          error: string | null
          eval_at: string | null
          eval_axes: Json | null
          eval_fail: number | null
          eval_pass: number | null
          eval_unknown: number | null
          formats_rendered: number | null
          id: string
          kind: string
          note: string | null
          packaged_at: string | null
          published_at: string | null
          rendered_at: string | null
          scenes: number | null
          seconds: number | null
          stage: string
          stage_before_fail: string | null
          thumb: boolean | null
          updated_at: string
          video_id: string
          voice_clips: number | null
          voiced_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_jobs_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          n: number
          newest: string
          oldest: string
          stage: string
        }[]
      }
      video_request_add_revision: {
        Args: {
          p_author: string
          p_checks: Json
          p_design: Json
          p_id: string
          p_plan: Json
        }
        Returns: {
          author: string
          checks: NonNullable<Json>
          created_at: string
          design: NonNullable<Json>
          id: string
          plan: NonNullable<Json>
          request_id: string
          rev: number
        }
        SetofOptions: {
          from: "*"
          to: "video_request_revisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_request_advance: {
        Args: {
          p_error: string
          p_id: string
          p_phase: string
          p_video_id: string
        }
        Returns: {
          applied_at: string | null
          audience: string
          created_at: string
          created_by: string | null
          current_rev: number
          domain_id: string
          error: string | null
          formats: string[]
          id: string
          memo: string
          mode: string
          phase: string
          purpose: string
          target_key: string
          target_label: string
          updated_at: string
          video_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_request_cancel: {
        Args: { p_id: string }
        Returns: {
          applied_at: string | null
          audience: string
          created_at: string
          created_by: string | null
          current_rev: number
          domain_id: string
          error: string | null
          formats: string[]
          id: string
          memo: string
          mode: string
          phase: string
          purpose: string
          target_key: string
          target_label: string
          updated_at: string
          video_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_request_create: {
        Args: {
          p_audience: string
          p_domain: string
          p_formats: string[]
          p_memo: string
          p_mode?: string
          p_purpose: string
          p_target_key: string
          p_target_label: string
        }
        Returns: {
          applied_at: string | null
          audience: string
          created_at: string
          created_by: string | null
          current_rev: number
          domain_id: string
          error: string | null
          formats: string[]
          id: string
          memo: string
          mode: string
          phase: string
          purpose: string
          target_key: string
          target_label: string
          updated_at: string
          video_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_request_record_evaluation: {
        Args: { p_id: string; p_outcome: Json; p_spec: Json }
        Returns: {
          id: string
          measured_at: string
          outcome: NonNullable<Json>
          request_id: string
          rev: number
          spec: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "video_request_evaluations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_request_review: {
        Args: {
          p_comment: string
          p_decision: string
          p_id: string
          p_rev: number
        }
        Returns: {
          applied_at: string | null
          audience: string
          created_at: string
          created_by: string | null
          current_rev: number
          domain_id: string
          error: string | null
          formats: string[]
          id: string
          memo: string
          mode: string
          phase: string
          purpose: string
          target_key: string
          target_label: string
          updated_at: string
          video_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_restore: {
        Args: { p_video_id: string }
        Returns: {
          purged_at: string | null
          reason: string
          rerender_requested_at: string | null
          restored_at: string | null
          retired_at: string
          retired_by: string | null
          video_id: string
        }
        SetofOptions: {
          from: "*"
          to: "video_retirements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_retire: {
        Args: { p_reason: string; p_video_id: string }
        Returns: {
          purged_at: string | null
          reason: string
          rerender_requested_at: string | null
          restored_at: string | null
          retired_at: string
          retired_by: string | null
          video_id: string
        }
        SetofOptions: {
          from: "*"
          to: "video_retirements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_retire_mark_purged: {
        Args: { p_video_id: string }
        Returns: {
          purged_at: string | null
          reason: string
          rerender_requested_at: string | null
          restored_at: string | null
          retired_at: string
          retired_by: string | null
          video_id: string
        }
        SetofOptions: {
          from: "*"
          to: "video_retirements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_retire_rerendered: {
        Args: { p_video_id: string }
        Returns: {
          purged_at: string | null
          reason: string
          rerender_requested_at: string | null
          restored_at: string | null
          retired_at: string
          retired_by: string | null
          video_id: string
        }
        SetofOptions: {
          from: "*"
          to: "video_retirements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workspace_delivery_attempt_record: {
        Args: { p_attempt: number; p_delivery: string; p_request_key: string }
        Returns: string
      }
      workspace_delivery_current: {
        Args: { p_delivery: string }
        Returns: boolean
      }
      workspace_delivery_record: {
        Args: {
          p_approval: string
          p_line: string
          p_order: string
          p_qualification: string
          p_request_key: string
        }
        Returns: string
      }
      workspace_delivery_record_i1: {
        Args: {
          p_approval: string
          p_line: string
          p_order: string
          p_qualification: string
          p_request_key: string
        }
        Returns: string
      }
      workspace_delivery_record_i2: {
        Args: {
          p_approval: string
          p_line: string
          p_order: string
          p_qualification: string
          p_request_key: string
        }
        Returns: string
      }
      workspace_delivery_record_pre_ai_review: {
        Args: {
          p_approval: string
          p_line: string
          p_order: string
          p_qualification: string
          p_request_key: string
        }
        Returns: string
      }
      workspace_delivery_record_pre_dcp_admission: {
        Args: {
          p_approval: string
          p_line: string
          p_order: string
          p_qualification: string
          p_request_key: string
        }
        Returns: string
      }
      workspace_delivery_record_pre_supersession: {
        Args: {
          p_approval: string
          p_line: string
          p_order: string
          p_qualification: string
          p_request_key: string
        }
        Returns: string
      }
      workspace_demand_record: {
        Args: { p_canonical: string }
        Returns: string
      }
      workspace_line_fulfillment: {
        Args: { p_line: string }
        Returns: {
          delivered_total: number
          delivered_valid: number
          requested: number
          shortfall: number
        }[]
      }
    }
    Enums: {
      module_id:
        | "flashcard"
        | "spellforge"
        | "wordblitz"
        | "pairflip"
        | "scriptquiz"
        | "dictation"
        | "wordvault"
        | "workspace"
        | "textviewer"
        | "pirate_quest"
        | "cascade"
        | "connections"
        | "word-economy"
        | "daily-blitz"
        | "letter-forge"
        | "ghost-race"
        | "glyph-tongue"
        | "word-customs"
        | "lexicon-hands"
        | "lexicon-detective"
        | "morpheme-rules"
        | "silent-rule"
        | "lexicon-estate"
        | "word-orrery"
        | "wordsmith-vigil"
        | "morphmerge"
        | "wordfall-cadence"
        | "pirate-quest"
        | "echo"
      text_source: "library" | "direct-script" | "direct-file" | "shared-set"
      vcb_license_tier: "T1" | "T2" | "T3"
      vcb_queue_status:
        | "pending"
        | "exported"
        | "enriched"
        | "enriched_flagged"
        | "failed"
        | "skipped"
      vcb_run_status:
        | "created"
        | "ingesting"
        | "normalized"
        | "extracted"
        | "looked_up"
        | "enriching"
        | "qa"
        | "curating"
        | "publishing"
        | "published"
        | "failed"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      module_id: [
        "flashcard",
        "spellforge",
        "wordblitz",
        "pairflip",
        "scriptquiz",
        "dictation",
        "wordvault",
        "workspace",
        "textviewer",
        "pirate_quest",
        "cascade",
        "connections",
        "word-economy",
        "daily-blitz",
        "letter-forge",
        "ghost-race",
        "glyph-tongue",
        "word-customs",
        "lexicon-hands",
        "lexicon-detective",
        "morpheme-rules",
        "silent-rule",
        "lexicon-estate",
        "word-orrery",
        "wordsmith-vigil",
        "morphmerge",
        "wordfall-cadence",
        "pirate-quest",
        "echo",
      ],
      text_source: ["library", "direct-script", "direct-file", "shared-set"],
      vcb_license_tier: ["T1", "T2", "T3"],
      vcb_queue_status: [
        "pending",
        "exported",
        "enriched",
        "enriched_flagged",
        "failed",
        "skipped",
      ],
      vcb_run_status: [
        "created",
        "ingesting",
        "normalized",
        "extracted",
        "looked_up",
        "enriching",
        "qa",
        "curating",
        "publishing",
        "published",
        "failed",
      ],
    },
  },
} as const
