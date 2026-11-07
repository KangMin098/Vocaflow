<!-- docs/platform-audit/step3/migration-diff/ORIGIN_TABLE.md -->
# 버전별 origin/main 존재 · DB 이력 상태 (2026-11-08)

- 기준: 로컬 main `7bf033c36` 571 파일 · origin/main `f573ef8e5` · DB 이력 MCP list_migrations(2026-11-08, repair 반영).
- origin/main 에 없는 파일 **35** (버전 파일 24 · _pending 11) — 출처: 로컬 main 에 통합된 작업, 일일 main-sync 미반영분.
- DB 열: applied(version) 버전·이름 일치 · applied(name, db V) 이름 일치·DB 버전 다름 · applied(normalized name) 표기만 다름 · NOT_APPLIED 이력 없음 · _pending 은 의도적 미적용.

| 버전 | 파일 | origin/main | DB |
|---|---|---|---|
| 20251101000001 | 20251101000001_init_module_id_enum.sql | Y | applied(version) |
| 20251101000002 | 20251101000002_init_core_tables.sql | Y | applied(version) |
| 20251101000003 | 20251101000003_dictation_tables.sql | Y | applied(version) |
| 20251101000004 | 20251101000004_shared_library_tables.sql | Y | applied(version) |
| 20251101000005 | 20251101000005_user_stats_table.sql | Y | applied(version) |
| 20251101000006 | 20251101000006_triggers_and_rls.sql | Y | applied(version) |
| 20251101000007 | 20251101000007_indexes.sql | Y | applied(version) |
| 20260504101620 | 20260504101620_add_user_profile_role_and_cefr.sql | Y | applied(version) |
| 20260504104405 | 20260504104405_auth_user_profile_trigger.sql | Y | applied(version) |
| 20260504110406 | 20260504110406_update_handle_new_user_oauth_fallback.sql | Y | applied(version) |
| 20260504111203 | 20260504111203_handle_new_user_decode_display_name.sql | Y | applied(version) |
| 20260504144011 | 20260504144011_add_shared_dictionary.sql | Y | applied(version) |
| 20260504154153 | 20260504154153_add_dictionary_categories.sql | Y | applied(version) |
| 20260504160708 | 20260504160708_prepare_dictionary_for_seed_import.sql | Y | applied(version) |
| 20260508120000 | 20260508120000_lcp_v2.sql | Y | applied(name, db 20260508153722) |
| 20260508120100 | 20260508120100_lcp_v2_helpers.sql | Y | applied(name, db 20260508154442) |
| 20260508120200 | 20260508120200_lcp_v2_analyze.sql | Y | applied(name, db 20260508213031) |
| 20260508120300 | 20260508120300_lcp_v2_worker.sql | Y | applied(name, db 20260508222732) |
| 20260508120500 | 20260508120500_lcp_v2_enroll.sql | Y | applied(name, db 20260508224220) |
| 20260508120600 | 20260508120600_lcp_v2_source_catalogs.sql | Y | applied(name, db 20260509001048) |
| 20260513211749 | 20260513211749_fix_set_updated_at_search_path.sql | Y | applied(version) |
| 20260513211824 | 20260513211824_vcb_init.sql | Y | applied(version) |
| 20260513211839 | 20260513211839_vcb_seed_origin.sql | Y | applied(version) |
| 20260513211905 | 20260513211905_vcb_shared_words_extension.sql | Y | applied(version) |
| 20260514000000 | 20260514000000_vcb_sources_raw_bucket.sql | Y | applied(name, db 20260514141105) |
| 20260516210000 | 20260516210000_shared_dictionary_extension.sql | Y | applied(name, db 20260516212321) |
| 20260517235907 | 20260517235907_freq_corpus_columns.sql | Y | applied(name, db 20260517150027) |
| 20260518120000 | 20260518120000_wikibooks_activation.sql | Y | applied(history repaired 2026-11-08) |
| 20260518130000 | 20260518130000_shared_word_sets_category_bridge.sql | Y | applied(name, db 20260830073149) |
| 20260520000000 | 20260520000000_lexicon_v2_1_init.sql | Y | applied(name, db 20260519155302) |
| 20260520000100 | 20260520000100_kice_csat_seed_update.sql | Y | applied(name, db 20260519155333) |
| 20260520000200 | 20260520000200_shared_word_sets_curation_cols.sql | Y | applied(name, db 20260519155350) |
| 20260520000300 | 20260520000300_kice_csat_load_history.sql | Y | applied(name, db 20260519155411) |
| 20260520000400 | 20260520000400_curation_regenerate_fn.sql | Y | applied(name, db 20260519160302) |
| 20260520000500 | 20260520000500_kice_curation_seeds.sql | Y | applied(normalized name) |
| 20260520 | 20260520_120000_lexicon_phase1_expand.sql | Y | NOT_APPLIED |
| 20260521 | 20260521_140000_lexicon_phase2_backfill.sql | Y | applied(normalized name) |
| 20260521 | 20260521_200000_pos_normalize_cleanup.sql | Y | applied(normalized name) |
| 20260522 | 20260522_010000_lexicon_phase2_step2b_remediate.sql | Y | applied(normalized name) |
| 20260524 | 20260524_100000_vrl_v3_infrastructure.sql | Y | applied(normalized name) |
| 20260525 | 20260525_100000_vrl_v3_functions.sql | Y | applied(normalized name) |
| 20260526 | 20260526_100000_vrl_v3_classify.sql | Y | applied(normalized name) |
| 20260527 | 20260527_100000_vrl_claude_classify_prep.sql | Y | applied(normalized name) |
| 20260527 | 20260527_120000_admin_revert_published_book.sql | Y | applied(normalized name) |
| 20260528 | 20260528_120000_extract_book_vocabulary_admin.sql | Y | applied(normalized name) |
| 20260528 | 20260528_130000_find_unbound_book_lemmas.sql | Y | applied(normalized name) |
| 20260528 | 20260528_140000_book_extract_spelling_variants.sql | Y | applied(normalized name) |
| 20260529 | 20260529_120000_admin_delete_book.sql | Y | applied(normalized name) |
| 20260531 | 20260531_120000_unbound_cluster_base.sql | Y | applied(normalized name) |
| 20260531 | 20260531_140000_classify_archaic_candidates.sql | Y | applied(normalized name) |
| 20260531 | 20260531_160000_classify_archaic_candidates_unguard.sql | Y | applied(normalized name) |
| 20260531 | 20260531_170000_classify_archaic_candidates_cron.sql | Y | applied(normalized name) |
| 20260531 | 20260531_180000_find_unbound_morphology_columns.sql | Y | NOT_APPLIED |
| 20260531 | 20260531_190000_backfill_book_lemmas_fn.sql | Y | applied(normalized name) |
| 20260603 | 20260603_120000_library_chapters_group_label.sql | Y | applied(normalized name) |
| 20260603 | 20260603_130000_find_unbound_perf_prefilter.sql | Y | applied(normalized name) |
| 20260603 | 20260603_140000_extract_book_vocab_cache_fastpath.sql | Y | applied(normalized name) |
| 20260605120000 | 20260605120000_copyright_gate_us_license.sql | Y | applied(name, db 20260604221512) |
| 20260606120000 | 20260606120000_enroll_book_auto_subscribe_word_sets.sql | Y | applied(name, db 20260605154321) |
| 20260606123000 | 20260606123000_reattach_publish_book_word_sets_trigger.sql | Y | applied(name, db 20260605234511) |
| 20260606140000 | 20260606140000_drop_unused_indexes.sql | Y | applied(name, db 20260606003450) |
| 20260606140000 | 20260606140000_unify_book_vocab_selection.sql | Y | applied(name, db 20260606020213) |
| 20260607120000 | 20260607120000_unenroll_library_book.sql | Y | applied(name, db 20260606140316) |
| 20260607130000 | 20260607130000_admin_bulk_book_status.sql | Y | applied(name, db 20260606225815) |
| 20260607150000 | 20260607150000_admin_bulk_book_rollback_cascade.sql | Y | applied(name, db 20260606231723) |
| 20260607170000 | 20260607170000_admin_bulk_return_to_source.sql | Y | applied(name, db 20260607005258) |
| 20260607180000 | 20260607180000_archaic_candidates_first_seen_book_set_null.sql | Y | applied(name, db 20260607010118) |
| 20260608120000 | 20260608120000_acp_license_register_gate.sql | Y | applied(name, db 20260614051303) |
| 20260608120000 | 20260608120000_book_curation_jobs.sql | Y | applied(name, db 20260608221508) |
| 20260608120000 | 20260608120000_texts_user_book_group_id.sql | Y | applied(name, db 20260608222229) |
| 20260608121000 | 20260608121000_v_text_content_user_book_group.sql | Y | applied(normalized name) |
| 20260608123000 | 20260608123000_acp_nd_display_only_gate.sql | Y | applied(name, db 20260614053303) |
| 20260608126000 | 20260608126000_acp_lexical_noise_gate.sql | Y | applied(name, db 20260614061144) |
| 20260613120000 | 20260613120000_library_chapters_source_href.sql | Y | applied(name, db 20260613031420) |
| 20260613130000 | 20260613130000_word_set_source_sentence.sql | Y | applied(name, db 20260613064727) |
| 20260613140000 | 20260613140000_shared_dictionary_inflected_forms.sql | Y | applied(name, db 20260613112002) |
| 20260613150000 | 20260613150000_inflected_forms_irregulars.sql | Y | applied(name, db 20260613113510) |
| 20260613160000 | 20260613160000_resolve_via_inflected_forms.sql | Y | applied(name, db 20260613114332) |
| 20260613170000 | 20260613170000_inflected_forms_irregular_complete.sql | Y | applied(name, db 20260613123155) |
| 20260614120000 | 20260614120000_library_source_check_add_lit2go.sql | Y | applied(name, db 20260613124924) |
| 20260614130000 | 20260614130000_acp_article_audio_url.sql | Y | applied(name, db 20260613134317) |
| 20260614130000 | 20260614130000_library_seed_catalog_source_add_lit2go.sql | Y | applied(name, db 20260613134050) |
| 20260614140000 | 20260614140000_acp_article_seed_catalog.sql | Y | applied(name, db 20260613135949) |
| 20260614150000 | 20260614150000_views_security_invoker.sql | Y | applied(name, db 20260614011809) |
| 20260614160000 | 20260614160000_library_articles_admin_rls.sql | Y | applied(name, db 20260614013708) |
| 20260614180000 | 20260614180000_acp_article_word_set_pipeline.sql | Y | applied(name, db 20260614030227) |
| 20260614190000 | 20260614190000_lcp_storyweaver_source.sql | Y | applied(name, db 20260614042705) |
| 20260614200000 | 20260614200000_article_v_level_ssot_unify.sql | Y | applied(name, db 20260614040400) |
| 20260614200000 | 20260614200000_lcp_storyweaver_seed_catalog.sql | Y | applied(name, db 20260614045253) |
| 20260614200000 | 20260614200000_library_books_is_picture_book.sql | Y | applied(name, db 20260614110040) |
| 20260614210000 | 20260614210000_shared_word_sets_category_add_library_article.sql | Y | applied(name, db 20260614042635) |
| 20260614220000 | 20260614220000_acp_admin_revert_delete_article.sql | Y | applied(name, db 20260614084117) |
| 20260614220000 | 20260614220000_fix_bulk_requeue_seed_unlock.sql | Y | applied(name, db 20260614085157) |
| 20260614230000 | 20260614230000_acp_article_source_add_3sources.sql | Y | applied(name, db 20260614090528) |
| 20260614230000 | 20260614230000_fix_overclassified_concrete_words.sql | Y | NOT_APPLIED |
| 20260614240000 | 20260614240000_acp_remove_arxiv_source.sql | Y | applied(name, db 20260614094734) |
| 20260620030000 | 20260620030000_extraction_fixed_learnable_floor.sql | Y | applied(name, db 20260620060529) |
| 20260620040000 | 20260620040000_p5a_freq_rank_backfill_from_ext.sql | Y | applied(name, db 20260620062126) |
| 20260620050000 | 20260620050000_p2_composite_redesign.sql | Y | applied(name, db 20260620063238) |
| 20260620060000 | 20260620060000_p3_publish_cap40.sql | Y | applied(name, db 20260620064003) |
| 20260620061000 | 20260620061000_p3b_drop_old_publish_overload.sql | Y | applied(name, db 20260620064254) |
| 20260620070000 | 20260620070000_p4_unify_composite_core.sql | Y | applied(name, db 20260620064855) |
| 20260620080000 | 20260620080000_republish_library_books_with_p1_p4.sql | Y | NOT_APPLIED |
| 20260621120000 | 20260621120000_voa_publish_require_audio_gate.sql | Y | applied(name, db 20260621033412) |
| 20260628111709 | 20260628111709_acp_delete_article_seed_unlock.sql | Y | applied(version) |
| 20260628111753 | 20260628111753_acp_bulk_requeue_articles.sql | Y | applied(version) |
| 20260628120000 | 20260628120000_p6_enroll_subscribe_i_plus_one.sql | Y | applied(name, db 20260628032242) |
| 20260628130000 | 20260628130000_p6_6_enroll_v0_undiagnosed_guard.sql | Y | applied(name, db 20260628040945) |
| 20260628140000 | 20260628140000_scriptquiz_question_ko.sql | Y | applied(name, db 20260628060321) |
| 20260628150000 | 20260628150000_p0_daily_activity_agg_known_word_count.sql | Y | applied(name, db 20260628071513) |
| 20260628160000 | 20260628160000_p1_learning_goals.sql | Y | applied(name, db 20260628072648) |
| 20260628170000 | 20260628170000_p2_weekly_reports.sql | Y | applied(name, db 20260628073556) |
| 20260628180000 | 20260628180000_p4_l3_class_data_model.sql | Y | applied(name, db 20260628075540) |
| 20260628190000 | 20260628190000_p4_2_join_class_by_code.sql | Y | applied(name, db 20260628080546) |
| 20260628200000 | 20260628200000_p1_redesign_study_plan_items.sql | Y | applied(name, db 20260628113320) |
| 20260628210000 | 20260628210000_p1_plan_rich_compose.sql | Y | applied(name, db 20260628131951) |
| 20260628220000 | 20260628220000_p1_plan_weekday_per_item.sql | Y | applied(name, db 20260628144302) |
| 20260702120000 | 20260702120000_scriptquiz_curated_chapter_quiz.sql | Y | applied(name, db 20260701161236) |
| 20260703120000 | 20260703120000_p0_security_rls_hardening.sql | Y | applied(name, db 20260703130635) |
| 20260703120010 | 20260703120010_p0_drop_p5a_backup_table.sql | Y | applied(name, db 20260703130645) |
| 20260704043934 | 20260704043934_quality_metrics.sql | Y | applied(version) |
| 20260704090000 | 20260704090000_lbv_lemma_insert_gate.sql | Y | applied(name, db 20260704044208) |
| 20260705100000 | 20260705100000_quiz_catalog_published_gate.sql | Y | applied(name, db 20260704225928) |
| 20260705101000 | 20260705101000_recommend_book_iplus1_tier.sql | Y | applied(name, db 20260704230007) |
| 20260705110000 | 20260705110000_classified_by_allow_new_models.sql | Y | applied(name, db 20260704230724) |
| 20260705120000 | 20260705120000_acp_library_articles_feed_label.sql | Y | applied(name, db 20260705010607) |
| 20260706000000 | 20260706000000_admin_collect_quality_metrics.sql | Y | applied(version) |
| 20260706010000 | 20260706010000_vrl_admin_read_policies.sql | Y | applied(name, db 20260706134833) |
| 20260706024846 | 20260706024846_p1_plan_multi_entry.sql | Y | applied(version) |
| 20260706120000 | 20260706120000_unify_quiz_into_curation_jobs.sql | Y | applied(name, db 20260706014210) |
| 20260706130000 | 20260706130000_drain_review_tasks_level_vocab.sql | Y | applied(name, db 20260706024646) |
| 20260708120000 | 20260708120000_acp_source_check_add_owid.sql | Y | applied(name, db 20260708223730) |
| 20260708120000 | 20260708120000_advisor_revoke_anon_definer.sql | Y | applied(name, db 20260709132237) |
| 20260708120500 | 20260708120500_advisor_revoke_public_definer.sql | Y | applied(name, db 20260709132429) |
| 20260709120000 | 20260709120000_library_books_source_add_pressbooks.sql | Y | applied(name, db 20260709131533) |
| 20260709130000 | 20260709130000_acp_source_check_add_factbook.sql | Y | applied(name, db 20260709134809) |
| 20260709135526 | 20260709135526_shared_words_chapter_column.sql | Y | applied(version) |
| 20260709140000 | 20260709140000_acp_source_check_add_elife.sql | Y | applied(name, db 20260709143951) |
| 20260709145433 | 20260709145433_lcm_chapter_v_level.sql | Y | applied(version) |
| 20260709194335 | 20260709194335_shared_word_sets_subscriber_count.sql | Y | applied(version) |
| 20260709194527 | 20260709194527_compute_book_chapter_v_levels.sql | Y | applied(version) |
| 20260710120000 | 20260710120000_ctp_catalog_syntax.sql | Y | applied(name, db 20260709150807) |
| 20260710120100 | 20260710120100_ctp_dcp_items.sql | Y | applied(name, db 20260709150823) |
| 20260710120200 | 20260710120200_ctp_runtime_tables.sql | Y | applied(name, db 20260709150853) |
| 20260710130000 | 20260710130000_ctp_compute_syntax_score.sql | Y | applied(name, db 20260709194508) |
| 20260710140000 | 20260710140000_ctp_syntax_wire_rpcs.sql | Y | applied(name, db 20260709194848) |
| 20260710150000 | 20260710150000_acp_seed_catalog_source_add_new.sql | Y | applied(name, db 20260709200409) |
| 20260710160000 | 20260710160000_lcp_seed_catalog_source_add_pressbooks.sql | Y | applied(name, db 20260709201707) |
| 20260710170000 | 20260710170000_ctp_dcp_items_table.sql | Y | applied(name, db 20260709202031) |
| 20260710180000 | 20260710180000_ctp_derive_learner_stage.sql | Y | applied(history repaired 2026-11-08) |
| 20260710190000 | 20260710190000_ctp_prescribe_today.sql | Y | applied(normalized name) |
| 20260710200000 | 20260710200000_ctp_grade_dcp_item.sql | Y | applied(history repaired 2026-11-08) |
| 20260710210000 | 20260710210000_acp_source_add_wikipedia.sql | Y | applied(name, db 20260709215040) |
| 20260710220000 | 20260710220000_acp_source_add_plos.sql | Y | applied(name, db 20260709224200) |
| 20260710230000 | 20260710230000_acp_source_add_wikivoyage.sql | Y | applied(name, db 20260711002712) |
| 20260711120000 | 20260711120000_acp_source_add_usgs.sql | Y | applied(name, db 20260711011754) |
| 20260711125000 | 20260711125000_add_arcade_game_module_ids.sql | Y | applied(name, db 20260711011813) |
| 20260711130000 | 20260711130000_acp_source_add_noaa.sql | Y | applied(name, db 20260711105007) |
| 20260712090000 | 20260712090000_ctp_dcp_grade_return_attempt.sql | Y | applied(name, db 20260711152319) |
| 20260712100000 | 20260712100000_ctp_dcp_items_kind_allow_book.sql | Y | applied(name, db 20260711154915) |
| 20260712120000 | 20260712120000_ctp_syntax_score_recalibrate.sql | Y | applied(history repaired 2026-11-08) |
| 20260712140000 | 20260712140000_compute_book_difficulty_v24.sql | Y | applied(history repaired 2026-11-08) |
| 20260712150000 | 20260712150000_lcp_book_difficulty_functions_record.sql | Y | applied(history repaired 2026-11-08) |
| 20260712160000 | 20260712160000_vcb_publish_commit_record.sql | Y | NOT_APPLIED |
| 20260712160000 | 20260712160000_vocab_context_pos.sql | Y | applied(name, db 20260712121244) |
| 20260712165000 | 20260712165000_vocab_context_sense_matching.sql | Y | NOT_APPLIED |
| 20260712165000 | 20260712165000_vrl_phase2_tables_columns_record.sql | Y | NOT_APPLIED |
| 20260712170000 | 20260712170000_insert_book_analysis_context_pos.sql | Y | NOT_APPLIED |
| 20260712170000 | 20260712170000_vrl_phase2_runtime_functions_record.sql | Y | NOT_APPLIED |
| 20260712180000 | 20260712180000_add_arcade_newconcept_module_ids.sql | Y | applied(name, db 20260712114138) |
| 20260712180000 | 20260712180000_lcp_book_word_set_label_v6_floor.sql | Y | applied(name, db 20260712115223) |
| 20260712190000 | 20260712190000_ctp_prescribe_today_dcp_band_cumulative.sql | Y | applied(name, db 20260712142750) |
| 20260713090000 | 20260713090000_ctp_stage_catalog_band_recalibrate.sql | Y | applied(name, db 20260712155138) |
| 20260713100000 | 20260713100000_add_lexicon_estate_module_id.sql | Y | applied(name, db 20260712161051) |
| 20260713100000 | 20260713100000_sd_word_register_noise_categories.sql | Y | NOT_APPLIED |
| 20260713100500 | 20260713100500_vocab_exclude_noise_registers.sql | Y | applied(history repaired 2026-11-08) |
| 20260713110000 | 20260713110000_add_word_orrery_module_id.sql | Y | applied(name, db 20260712170553) |
| 20260713150000 | 20260713150000_lookup_derivation_tier.sql | Y | applied(name, db 20260713011331) |
| 20260713160000 | 20260713160000_resolve_dict_headword.sql | Y | applied(name, db 20260713012619) |
| 20260713160500 | 20260713160500_book_extract_resolve_forms.sql | Y | applied(name, db 20260713012711) |
| 20260713161000 | 20260713161000_book_extract_surface_form_display.sql | Y | applied(name, db 20260713014019) |
| 20260713161500 | 20260713161500_book_extract_infer_form_pos.sql | Y | applied(name, db 20260713014758) |
| 20260713170000 | 20260713170000_unify_article_extract.sql | Y | applied(name, db 20260715220545) |
| 20260713171000 | 20260713171000_unify_user_extract.sql | Y | applied(name, db 20260715223622) |
| 20260713172000 | 20260713172000_infer_form_pos_helper.sql | Y | applied(name, db 20260715222833) |
| 20260713172500 | 20260713172500_book_article_use_helper.sql | Y | applied(name, db 20260715223406) |
| 20260713180000 | 20260713180000_word_familiarity.sql | Y | applied(name, db 20260715224958) |
| 20260713180500 | 20260713180500_extract_exclude_known.sql | Y | applied(name, db 20260715225103) |
| 20260717140000 | 20260717140000_word_roots.sql | Y | applied(name, db 20260716152354) |
| 20260717150000 | 20260717150000_wordset_category_etymology.sql | Y | applied(name, db 20260716233911) |
| 20260717160000 | 20260717160000_recommend_word_sets_redesign_tiers.sql | Y | applied(name, db 20260717030653) |
| 20260718000000 | 20260718000000_shared_dictionary_source_inflection_seed.sql | Y | applied(name, db 20260718202313) |
| 20260718100000 | 20260718100000_fix_extraction_surface_headword_binding.sql | Y | applied(name, db 20260718020641) |
| 20260718100010 | 20260718100010_create_extraction_judgments_table.sql | Y | applied(name, db 20260718020703) |
| 20260718100020 | 20260718100020_judgment_harness_rpcs.sql | Y | applied(name, db 20260718022338) |
| 20260718100030 | 20260718100030_backfill_kice_freq_rank_proxy.sql | Y | applied(name, db 20260718024458) |
| 20260718100040 | 20260718100040_content_quality_gate_fixes_F.sql | Y | applied(name, db 20260718103138) |
| 20260718100050 | 20260718100050_content_quality_gates_fn.sql | Y | applied(name, db 20260718103555) |
| 20260718100060 | 20260718100060_content_gate_nightly_cron.sql | Y | applied(name, db 20260718104613) |
| 20260718100070 | 20260718100070_republish_and_gate_wire.sql | Y | applied(name, db 20260718110652) |
| 20260718100080 | 20260718100080_g2_publish_gate_wire.sql | Y | applied(name, db 20260718111701) |
| 20260718100090 | 20260718100090_gate_acp_vcb_coverage.sql | Y | applied(name, db 20260718120133) |
| 20260718100100 | 20260718100100_vcb_noise_cleanup.sql | Y | applied(name, db 20260718120313) |
| 20260718100110 | 20260718100110_gate_perf_optimize.sql | Y | applied(name, db 20260718122040) |
| 20260718100120 | 20260718100120_gate_statement_timeout.sql | Y | applied(name, db 20260718122255) |
| 20260718100130 | 20260718100130_select_vocab_statement_timeout.sql | Y | applied(name, db 20260718123432) |
| 20260718100140 | 20260718100140_gate_details_drilldown.sql | Y | applied(name, db 20260718195006) |
| 20260720120000 | 20260720120000_shared_dictionary_field_provenance.sql | Y | applied(name, db 20260720234050) |
| 20260722120000 | 20260722120000_create_lexicon_clean.sql | Y | applied(name, db 20260722035732) |
| 20260722130000 | 20260722130000_lookup_lexicon_clean_rpc.sql | Y | applied(name, db 20260722040934) |
| 20260722140000 | 20260722140000_lookup_word_meaning_lexicon_clean_first.sql | Y | applied(name, db 20260722041906) |
| 20260722150000 | 20260722150000_lookup_word_meaning_drop_kaikki_tiers.sql | Y | applied(name, db 20260722130549) |
| 20260722160000 | 20260722160000_coverage_functions_repoint_lexicon_clean.sql | Y | applied(name, db 20260722131155) |
| 20260722170000 | 20260722170000_drop_coverage_lexicon.sql | Y | applied(normalized name) |
| 20260722180000 | 20260722180000_surface_variants_and_normalized_tier.sql | Y | applied(history repaired 2026-11-08) |
| 20260722190000 | 20260722190000_surface_variants_derivational_suffixes.sql | Y | NOT_APPLIED |
| 20260723120000 | 20260723120000_lookup_word_meaning_lang.sql | Y | applied(name, db 20260723014751) |
| 20260723130000 | 20260723130000_surface_variants_in_to_ing.sql | Y | applied(name, db 20260723041050) |
| 20260723131000 | 20260723131000_dialect_map_table.sql | Y | applied(name, db 20260723041223) |
| 20260723132000 | 20260723132000_lookup_word_meaning_dialect_tier.sql | Y | applied(name, db 20260723041327) |
| 20260723140000 | 20260723140000_surface_variants_dialect_archaic_rules.sql | Y | applied(name, db 20260723131813) |
| 20260723150000 | 20260723150000_spelling_norm_table.sql | Y | applied(name, db 20260723134743) |
| 20260723151000 | 20260723151000_lookup_word_meaning_spelling_tier.sql | Y | applied(name, db 20260723134937) |
| 20260723160000 | 20260723160000_surface_variants_ah_ingly.sql | Y | applied(name, db 20260723140849) |
| 20260723161000 | 20260723161000_dialect_map_negative_contractions.sql | Y | applied(name, db 20260723141000) |
| 20260724120000 | 20260724120000_shared_dictionary_dmetaphone_index.sql | Y | applied(name, db 20260723162310) |
| 20260724121000 | 20260724121000_lookup_word_meaning_suggestion_tier.sql | Y | applied(name, db 20260723162412) |
| 20260724130000 | 20260724130000_dialect_map_scots_na.sql | Y | applied(name, db 20260724031913) |
| 20260724140000 | 20260724140000_surface_variants_hyphen_precision.sql | Y | applied(name, db 20260724032635) |
| 20260724150000 | 20260724150000_lookup_word_meaning_dialect_inflection.sql | Y | applied(name, db 20260724033244) |
| 20260724160000 | 20260724160000_surface_variants_h_drop.sql | Y | applied(name, db 20260724063044) |
| 20260724170000 | 20260724170000_spelling_norm_curated_highfreq.sql | Y | applied(name, db 20260724090553) |
| 20260808120000 | 20260808120000_comic_pipeline.sql | Y | applied(history repaired 2026-11-08) |
| 20260808140000 | 20260808140000_comic_pipeline_fixes.sql | Y | applied(history repaired 2026-11-08) |
| 20260808160000 | 20260808160000_comic_read_progress.sql | Y | applied(history repaired 2026-11-08) |
| 20260808161400 | 20260808161400_pdcp_public_domain_comics.sql | Y | applied(version) |
| 20260808162601 | 20260808162601_pdcp_queue_states_and_monitoring.sql | Y | applied(version) |
| 20260808180000 | 20260808180000_comic_gen_observability.sql | Y | applied(history repaired 2026-11-08) |
| 20260808200000 | 20260808200000_comic_gen_models.sql | Y | applied(history repaired 2026-11-08) |
| 20260808220000 | 20260808220000_comic_gen_models_run_envs.sql | Y | NOT_APPLIED |
| 20260808240000 | 20260808240000_comic_catalog_p1.sql | Y | applied(name, db 20260808154027) |
| 20260808240000 | 20260808240000_comic_styles.sql | Y | NOT_APPLIED |
| 20260809030000 | 20260809030000_pdcp_adapter_browser_assist_and_term_expired_basis.sql | Y | applied(name, db 20260809015730) |
| 20260809040000 | 20260809040000_harden_public_reference_tables_and_drop_scratch.sql | Y | applied(name, db 20260809022205) |
| 20260809120000 | 20260809120000_add_remaining_arcade_module_ids.sql | Y | applied(name, db 20260809015801) |
| 20260809120000 | 20260809120000_comic_reader_format.sql | Y | applied(name, db 20260809015208) |
| 20260809120419 | 20260809120419_lbv_resolution_diagnostics.sql | Y | applied(version) |
| 20260809120437 | 20260809120437_v_book_extraction_stats_v2.sql | Y | applied(version) |
| 20260809155433 | 20260809155433_find_unbound_resolution_aware.sql | Y | applied(version) |
| 20260810113051 | 20260810113051_vocab_selection_relative_band.sql | Y | applied(version) |
| 20260810113116 | 20260810113116_shared_words_v_level.sql | Y | applied(version) |
| 20260810115121 | 20260810115121_noise_blacklist_is_blocking.sql | Y | applied(version) |
| 20260810115154 | 20260810115154_find_unbound_respect_is_blocking.sql | Y | applied(version) |
| 20260810135205 | 20260810135205_lookup_proper_noun_guard_and_tier_order.sql | Y | applied(version) |
| 20260810232100 | 20260810232100_dialect_map_verified_eye_dialect.sql | Y | applied(version) |
| 20260810233306 | 20260810233306_republish_book_word_sets_band_and_vlevel.sql | Y | applied(version) |
| 20260810234335 | 20260810234335_list_book_support_vocab.sql | Y | applied(version) |
| 20260811035506 | 20260811035506_views_security_invoker_extraction.sql | Y | applied(version) |
| 20260811035529 | 20260811035529_fix_chapter_html_entities.sql | Y | applied(version) |
| 20260811035548 | 20260811035548_decode_entities_in_stored_sentences.sql | Y | applied(version) |
| 20260811040100 | 20260811040100_decode_entities_article_sentences.sql | Y | applied(version) |
| 20260811044703 | 20260811044703_negation_preserving_binding.sql | Y | applied(version) |
| 20260811045255 | 20260811045255_extraction_quality_audit.sql | Y | applied(version) |
| 20260811045603 | 20260811045603_abbrev_binding_and_ghost_purge.sql | Y | applied(version) |
| 20260811053500 | 20260811053500_dict_pos_sense_backfill.sql | Y | applied(version) |
| 20260811090000 | 20260811090000_pdcp_modernize_stage_and_run_anchor.sql | Y | applied(name, db 20260811035618) |
| 20260811111430 | 20260811111430_lemma_dominant_pos_fallback.sql | Y | applied(name, db 20260811111124) |
| 20260811114612 | 20260811114612_blacklist_release_various.sql | Y | applied(version) |
| 20260811121439 | 20260811121439_archaic_tier.sql | Y | applied(version) |
| 20260811121523 | 20260811121523_archaic_tier_coverage_defer.sql | Y | applied(version) |
| 20260811125842 | 20260811125842_en_inflection_men_plural.sql | Y | applied(version) |
| 20260811132526 | 20260811132526_en_inflection_men_plural_defer.sql | Y | applied(version) |
| 20260811132640 | 20260811132640_deliver_chapter_vocab.sql | Y | applied(version) |
| 20260811135625 | 20260811135625_commit_chapter_vocab.sql | Y | applied(version) |
| 20260811224630 | 20260811224630_incremental_audit_and_stats_maintenance.sql | Y | applied(version) |
| 20260812025315 | 20260812025315_drop_extraction_test_corpus_reclaim_space.sql | Y | applied(version) |
| 20260812025420 | 20260812025420_audit_text_presence_cheap.sql | Y | applied(version) |
| 20260812034100 | 20260812034100_maintain_stats_readonly_only.sql | Y | applied(name, db 20260812034330) |
| 20260812092104 | 20260812092104_audit_text_presence_trim_edges.sql | Y | applied(version) |
| 20260812093000 | 20260812093000_restore_word_familiarity.sql | Y | applied(name, db 20260811221658) |
| 20260812101500 | 20260812101500_restore_vocab_raw_texts.sql | Y | applied(name, db 20260812035402) |
| 20260812113000 | 20260812113000_restore_csat_item_attempts.sql | Y | applied(name, db 20260812071959) |
| 20260812124500 | 20260812124500_restore_class_data_model.sql | Y | applied(name, db 20260812074137) |
| 20260812133000 | 20260812133000_restore_pending_words.sql | Y | applied(name, db 20260812081442) |
| 20260812150000 | 20260812150000_dictation_persistence.sql | Y | applied(name, db 20260812103036) |
| 20260812160000 | 20260812160000_fix_i10_gate_drop_cap40.sql | Y | applied(name, db 20260812111636) |
| 20260813090000 | 20260813090000_scores_content_ref.sql | Y | applied(name, db 20260813082830) |
| 20260813103000 | 20260813103000_simplicissimus_unbound_disposition.sql | Y | applied(name, db 20260813110907) |
| 20260813104500 | 20260813104500_foreign_citation_marking.sql | Y | applied(name, db 20260813111017) |
| 20260813110729 | 20260813110729_word_set_rls_inherit_source_gate.sql | Y | applied(version) |
| 20260813112000 | 20260813112000_dict_drain_simplicissimus_6.sql | Y | applied(name, db 20260813111443) |
| 20260814015130 | 20260814015130_quality_metrics_ssot_drift.sql | Y | applied(version) |
| 20260814024656 | 20260814024656_rpc_inherit_book_gate.sql | Y | applied(version) |
| 20260814090000 | 20260814090000_module_id_echo.sql | Y | applied(normalized name) |
| 20260814113000 | 20260814113000_inflection_ves_and_ish_derivation.sql | Y | applied(name, db 20260814030510) |
| 20260814150000 | 20260814150000_user_profiles_privilege_escalation_guard.sql | Y | applied(name, db 20260814115338) |
| 20260815020000 | 20260815020000_close_client_writable_gaps.sql | Y | applied(name, db 20260815000509) |
| 20260815060000 | 20260815060000_dictation_session_items.sql | Y | applied(normalized name) |
| 20260815082641 | 20260815082641_ngsl_basic_gaps_set_classified_by.sql | Y | applied(version) |
| 20260815082723 | 20260815082723_backup_template_examples_before_purge.sql | Y | applied(version) |
| 20260815090000 | 20260815090000_ngsl_top2000_basic_gaps.sql | Y | applied(name, db 20260815082529) |
| 20260815092528 | 20260815092528_template_examples_residue_escaped_headwords.sql | Y | applied(version) |
| 20260815093000 | 20260815093000_template_examples_remove_and_reauthor.sql | Y | applied(name, db 20260815082826) |
| 20260815120000 | 20260815120000_i7_phrase_unit_carveout.sql | Y | applied(name, db 20260815021834) |
| 20260815150000 | 20260815150000_recommend_by_blueprint.sql | Y | applied(name, db 20260815062032) |
| 20260815170000 | 20260815170000_word_set_cover_image.sql | Y | applied(name, db 20260815093406) |
| 20260816003000 | 20260816003000_daily_activity_total_seconds.sql | Y | applied(name, db 20260816050001) |
| 20260816030000 | 20260816030000_dictation_attempt_unique.sql | Y | applied(normalized name) |
| 20260816045450 | 20260816045450_publish_lookup_prefers_registered_inflections.sql | Y | applied(version) |
| 20260816045733 | 20260816045733_backfill_published_word_lemma_rebind.sql | Y | applied(version) |
| 20260816140000 | 20260816140000_retire_word_lexicon_rpcs.sql | Y | applied(name, db 20260816050028) |
| 20260816160000 | 20260816160000_topic_corpus_ingest.sql | Y | applied(name, db 20260816061819) |
| 20260816170000 | 20260816170000_topic_corpus_local_sources.sql | Y | applied(name, db 20260816111345) |
| 20260816180000 | 20260816180000_fix_topic_corpus_gap_conflict.sql | Y | applied(name, db 20260816115133) |
| 20260816200000 | 20260816200000_pd_comic_taxonomy.sql | Y | applied(name, db 20260816143227) |
| 20260817052824 | 20260817052824_acp_compose_foundation.sql | Y | applied(version) |
| 20260817053009 | 20260817053009_acp_compose_batch_regroup.sql | Y | applied(version) |
| 20260817055500 | 20260817055500_acp_compose_source_access_record.sql | Y | applied(name, db 20260817055624) |
| 20260817061500 | 20260817061500_acp_compose_feeds.sql | Y | applied(name, db 20260817062650) |
| 20260817064000 | 20260817064000_acp_compose_jobs.sql | Y | applied(name, db 20260817072513) |
| 20260817070000 | 20260817070000_acp_compose_shelf_candidates.sql | Y | applied(name, db 20260817082400) |
| 20260817120000 | 20260817120000_pd_comic_dedupe_scans.sql | Y | applied(name, db 20260817022616) |
| 20260817130204 | 20260817130204_class_assignments.sql | Y | applied(version) |
| 20260818020000 | 20260818020000_acp_compose_candidates.sql | Y | applied(name, db 20260817153550) |
| 20260821090000 | 20260821090000_csat_dcp_items_new_types.sql | Y | applied(name, db 20260821002442) |
| 20260821093000 | 20260821093000_prescribe_today_playable_types.sql | Y | applied(name, db 20260821005944) |
| 20260821100000 | 20260821100000_csat_dcp_items_vocab_choice_type.sql | Y | applied(name, db 20260821010014) |
| 20260821110000 | 20260821110000_csat_dcp_items_grammar_choice_type.sql | Y | applied(name, db 20260821013337) |
| 20260821120000 | 20260821120000_textbook_shelf_inventory.sql | Y | applied(name, db 20260821134349) |
| 20260821140000 | 20260821140000_user_textbook_selections.sql | Y | applied(name, db 20260821143943) |
| 20260822013136 | 20260822013136_dcp_attempts_and_choice_grading.sql | Y | applied(version) |
| 20260822084401 | 20260822084401_article_cover_image.sql | Y | applied(version) |
| 20260822090000 | 20260822090000_textbook_shelf_sources.sql | Y | applied(name, db 20260822005559) |
| 20260822100000 | 20260822100000_dictionary_categories_public_read.sql | Y | applied(name, db 20260822013314) |
| 20260822110000 | 20260822110000_prescribe_today_textbook_steer.sql | Y | applied(name, db 20260822053708) |
| 20260822120000 | 20260822120000_csat_dcp_items_long_types.sql | Y | applied(name, db 20260822034554) |
| 20260822140000 | 20260822140000_grade_dcp_item_mood.sql | Y | applied(name, db 20260822053520) |
| 20260822160000 | 20260822160000_csat_dcp_items_long_expository.sql | Y | applied(name, db 20260822064358) |
| 20260824231552 | 20260824231552_word_set_example_resync.sql | Y | applied(version) |
| 20260825114639 | 20260825114639_topic_corpus_language_gate.sql | Y | applied(version) |
| 20260825120000 | 20260825120000_game_ranking.sql | Y | applied(name, db 20260824224004) |
| 20260825140000 | 20260825140000_game_ranking_plan_fix.sql | Y | applied(name, db 20260825094350) |
| 20260825161641 | 20260825161641_funnel_events.sql | Y | applied(version) |
| 20260826102742 | 20260826102742_lcp_requeue_failed.sql | Y | applied(version) |
| 20260826102758 | 20260826102758_textfit_resolve_levels.sql | Y | applied(version) |
| 20260826103132 | 20260826103132_admin_requeue_book_single_enqueue.sql | Y | applied(version) |
| 20260826120000 | 20260826120000_peek_class_by_code.sql | Y | applied(name, db 20260826091133) |
| 20260826123000 | 20260826123000_vocab_origin_assignment.sql | Y | applied(name, db 20260826095236) |
| 20260826140000 | 20260826140000_curriculum_bands.sql | Y | applied(name, db 20260826130856) |
| 20260826160000 | 20260826160000_dict_categorical_single_pass.sql | Y | applied(name, db 20260826145433) |
| 20260830020000 | 20260830020000_add_futurity_to_article_source_check.sql | Y | applied(name, db 20260829172439) |
| 20260830120000 | 20260830120000_add_csat_fit_to_library_articles.sql | Y | applied(name, db 20260830043445) |
| 20260830140000 | 20260830140000_textbook_volume_renders.sql | Y | applied(name, db 20260830043913) |
| 20260830141000 | 20260830141000_tvr_distinct_volumes_nullable.sql | Y | applied(name, db 20260830044325) |
| 20260830150000 | 20260830150000_textbook_vocab_counts_use_gin.sql | Y | applied(name, db 20260830050011) |
| 20260830160000 | 20260830160000_shared_word_sets_brand.sql | Y | applied(name, db 20260830073238) |
| 20260830170000 | 20260830170000_dcp_items_shelf_aggregate_indexes.sql | Y | applied(name, db 20260830135422) |
| 20260830170000 | 20260830170000_shared_dictionary_example_ko.sql | Y | applied(name, db 20260830095014) |
| 20260830180000 | 20260830180000_dcp_items_autovacuum_insert_tuning.sql | Y | applied(name, db 20260830143721) |
| 20260830230000 | 20260830230000_tvr_article_inventory.sql | Y | applied(name, db 20260830144627) |
| 20260831090000 | 20260831090000_textbook_shelf_stats_materialized.sql | Y | applied(name, db 20260830152552) |
| 20260831093411 | 20260831093411_drop_unused_and_duplicate_indexes.sql | Y | applied(version) |
| 20260831093427 | 20260831093427_close_anon_exposure_on_definer_views.sql | Y | applied(version) |
| 20260831100000 | 20260831100000_textbook_curriculum_vocab_materialized.sql | Y | applied(name, db 20260831032517) |
| 20260831124820 | 20260831124820_unschedule_dead_hot_dictionary_cron.sql | Y | applied(version) |
| 20260831130000 | 20260831130000_quality_drift_rotating_sample.sql | Y | applied(name, db 20260831131623) |
| 20260901040000 | 20260901040000_lav_drop_dead_columns.sql | Y | applied(name, db 20260901035443) |
| 20260901060000 | 20260901060000_prune_article_vocab_sentences.sql | Y | applied(name, db 20260901044228) |
| 20260902055354 | 20260902055354_csat_analysis_pipeline.sql | Y | applied(version) |
| 20260902063650 | 20260902063650_csat_coverage_fix_false_positive.sql | Y | applied(version) |
| 20260902160000 | 20260902160000_storyweaver_source.sql | Y | applied(name, db 20260902065159) |
| 20260903114408 | 20260903114408_shelf_stats_refresh_interval_30min.sql | Y | applied(version) |
| 20260903120000 | 20260903120000_space_place_source.sql | Y | applied(name, db 20260903113649) |
| 20260903121358 | 20260903121358_revoke_anon_execute_unguarded_writer_definers.sql | Y | applied(version) |
| 20260903121759 | 20260903121759_revoke_public_execute_unguarded_writer_definers.sql | Y | applied(version) |
| 20260904084631 | 20260904084631_revoke_anon_admin_rpcs_and_lemma_pos_mv.sql | Y | applied(version) |
| 20260904120000 | 20260904120000_allow_gutenberg_source.sql | Y | applied(name, db 20260904101723) |
| 20260905084613 | 20260905084613_textfit_resolve_levels_public.sql | Y | applied(name, db 20260904234655) |
| 20260905100000 | 20260905100000_frym_and_ocean_facts_source.sql | Y | applied(name, db 20260905021914) |
| 20260905160000 | 20260905160000_shared_words_pronunciation_sync.sql | Y | applied(name, db 20260905071222) |
| 20260905161000 | 20260905161000_lbv_lemma_prefer_frequent.sql | Y | applied(name, db 20260905071450) |
| 20260905225539 | 20260905225539_acp_article_rollup.sql | Y | applied(version) |
| 20260905225559 | 20260905225559_csat_dcp_inventory.sql | Y | applied(version) |
| 20260905235953 | 20260905235953_idx_dcp_items_ref_id.sql | Y | applied(version) |
| 20260906000100 | 20260906000100_acp_article_rollup_published_only.sql | Y | applied(name, db 20260905234137) |
| 20260906001200 | 20260906001200_drop_csat_dcp_inventory_superseded.sql | Y | applied(name, db 20260906004852) |
| 20260906010000 | 20260906010000_db_health_metrics.sql | Y | applied(name, db 20260906010709) |
| 20260906010500 | 20260906010500_db_health_integrity.sql | Y | applied(name, db 20260906011156) |
| 20260906011000 | 20260906011000_db_health_advisor_fix.sql | Y | applied(name, db 20260906011127) |
| 20260906011500 | 20260906011500_db_health_integrity_noise_filter.sql | Y | applied(name, db 20260906011427) |
| 20260906014416 | 20260906014416_idx_lbv_word_lemma.sql | Y | applied(version) |
| 20260906014615 | 20260906014615_idx_sd_meaning_ko_present.sql | Y | applied(version) |
| 20260906015200 | 20260906015200_lbv_autovacuum_scale_factor.sql | Y | applied(name, db 20260906015725) |
| 20260906020000 | 20260906020000_db_health_findings.sql | Y | applied(name, db 20260906011926) |
| 20260906030000 | 20260906030000_fix_analyze_book_vrl_column.sql | Y | applied(name, db 20260906014754) |
| 20260906030000 | 20260906030000_funnel_events_allow_missing_events.sql | Y | applied(name, db 20260905225251) |
| 20260906031000 | 20260906031000_db_health_exceptions.sql | Y | applied(name, db 20260906015322) |
| 20260906040000 | 20260906040000_db_health_anomaly_checkpoint.sql | Y | applied(name, db 20260906023409) |
| 20260906050000 | 20260906050000_db_health_search_path_scope.sql | Y | applied(name, db 20260906071128) |
| 20260906060000 | 20260906060000_db_health_queue_axis.sql | Y | applied(name, db 20260906073026) |
| 20260906061000 | 20260906061000_db_health_queue_axis_separate.sql | Y | applied(name, db 20260906073520) |
| 20260906063831 | 20260906063831_idx_la_band_id.sql | Y | applied(version) |
| 20260906065438 | 20260906065438_fix_enqueue_curation_jobs_on_conflict.sql | Y | applied(version) |
| 20260906074500 | 20260906074500_batch_first_sentence_repair.sql | Y | applied(name, db 20260912123325) |
| 20260906093000 | 20260906093000_grade_dcp_item_explain_on_correct.sql | Y | applied(name, db 20260906004450) |
| 20260906103500 | 20260906103500_textbook_volume_renders_series.sql | Y | applied(name, db 20260906102655) |
| 20260906190000 | 20260906190000_db_health_live.sql | Y | applied(name, db 20260906105519) |
| 20260906190500 | 20260906190500_db_health_actions.sql | Y | applied(name, db 20260906105612) |
| 20260906200000 | 20260906200000_csat_source_console.sql | Y | applied(name, db 20260906111534) |
| 20260906215000 | 20260906215000_db_health_live_now_window.sql | Y | applied(name, db 20260906125159) |
| 20260908035514 | 20260908035514_db_health_stats_criterion_pg_statistic.sql | Y | applied(version) |
| 20260908035616 | 20260908035616_lcp_worker_loud_when_blocked.sql | Y | applied(version) |
| 20260908042344 | 20260908042344_pin_search_path_public_funcs.sql | Y | applied(version) |
| 20260908051907 | 20260908051907_idx_shared_words_source_queue_id_partial.sql | Y | applied(version) |
| 20260912210000 | 20260912210000_csat_item_reviews.sql | Y | applied(name, db 20260912120853) |
| 20260912221500 | 20260912221500_user_textbook_selections_series.sql | Y | applied(name, db 20260912131547) |
| 20260912235900 | 20260912235900_funnel_events_video.sql | Y | applied(name, db 20260912233626) |
| 20260913000100 | 20260913000100_video_bucket.sql | Y | applied(name, db 20260912233645) |
| 20260913013946 | 20260913013946_csat_exams_paper_form.sql | Y | applied(version) |
| 20260913120000 | 20260913120000_video_jobs.sql | Y | applied(name, db 20260913133253) |
| 20260914090000 | 20260914090000_video_job_eval.sql | Y | applied(name, db 20260914042359) |
| 20260914120000 | 20260914120000_csat_item_reviews_digest.sql | Y | applied(name, db 20260914024558) |
| 20260915033000 | 20260915033000_funnel_allow_csat_evidence_opened.sql | Y | applied(name, db 20260915033331) |
| 20260915143000 | 20260915143000_funnel_allow_csat_overlay.sql | Y | applied(name, db 20260915052123) |
| 20260916021500 | 20260916021500_csat_trap_attempts.sql | Y | applied(name, db 20260915181827) |
| 20260916120000 | 20260916120000_funnel_allow_csat_rest.sql | Y | applied(name, db 20260917005619) |
| 20260917150000 | 20260917150000_funnel_allow_csat_lecture.sql | Y | applied(name, db 20260917070408) |
| 20260917190000 | 20260917190000_funnel_allow_csat_session.sql | Y | applied(name, db 20260917114953) |
| 20260917200000 | 20260917200000_csat_session_records.sql | Y | applied(name, db 20260917115047) |
| 20260918140000 | 20260918140000_csat_source_eligibility_cache.sql | Y | applied(name, db 20260918140224) |
| 20260918140100 | 20260918140100_csat_source_eligibility_consumers.sql | Y | applied(name, db 20260918141948) |
| 20260919100000 | 20260919100000_funnel_allow_fit_paint.sql | Y | applied(name, db 20260918232454) |
| 20260919120000 | 20260919120000_methodology_intelligence.sql | Y | applied(name, db 20260919031959) |
| 20260919231528 | 20260919231528_default_privileges_revoke_anon_execute.sql | Y | applied(version) |
| 20260919231822 | 20260919231822_default_privileges_revoke_public_execute.sql | Y | applied(version) |
| 20260919232557 | 20260919232557_default_privileges_global_revoke_public_execute.sql | Y | applied(version) |
| 20260920014828 | 20260920014828_revoke_video_job_writers_from_clients.sql | Y | applied(version) |
| 20260920023713 | 20260920023713_revoke_csat_source_eligibility_from_anon.sql | Y | applied(version) |
| 20260920120000 | 20260920120000_grade_dcp_band_is_fit_not_eligibility.sql | Y | applied(name, db 20260920011614) |
| 20260922090000 | 20260922090000_funnel_allow_hub_portal.sql | Y | applied(name, db 20260922004102) |
| 20260923060000 | 20260923060000_csat_pipeline_approvals.sql | Y | applied(name, db 20260923004646) |
| 20260923060100 | 20260923060100_csat_drain_runs.sql | Y | applied(name, db 20260923004729) |
| 20260923060200 | 20260923060200_textbook_volume_renders_status.sql | Y | applied(name, db 20260923004815) |
| 20260923060300 | 20260923060300_csat_item_state.sql | Y | applied(name, db 20260923004833) |
| 20260923060400 | 20260923060400_csat_source_eligibility_tally.sql | Y | applied(name, db 20260923004847) |
| 20260923103943 | 20260923103943_csat_items_public_readonly.sql | Y | applied(version) |
| 20260923104145 | 20260923104145_english_irregular_forms_read_policy.sql | Y | applied(version) |
| 20260923104258 | 20260923104258_db_efficiency_cron_autovacuum.sql | Y | applied(version) |
| 20260923104726 | 20260923104726_rls_initplan_and_dead_policies.sql | Y | applied(version) |
| 20260923105031 | 20260923105031_drop_dead_views.sql | Y | applied(version) |
| 20260923115413 | 20260923115413_db_health_stale_criterion_fix.sql | Y | applied(version) |
| 20260923205725 | 20260923205725_csat_source_eligibility_uses.sql | Y | applied(version) |
| 20260923232916 | 20260923232916_article_word_set_require_vocab.sql | Y | applied(version) |
| 20260924070635 | 20260924070635_drop_dead_dict_mining_rpcs.sql | Y | applied(version) |
| 20260924120000 | 20260924120000_video_requests.sql | Y | applied(name, db 20260924034827) |
| 20260924130000 | 20260924130000_video_requests_format_ids.sql | Y | applied(name, db 20260924035943) |
| 20260924150000 | 20260924150000_csat_source_live_rollup.sql | Y | applied(name, db 20260924142507) |
| 20260924150000 | 20260924150000_eligibility_accept_policy_v4.sql | Y | applied(name, db 20260924033904) |
| 20260924150000 | 20260924150000_video_retire_replace.sql | Y | applied(name, db 20260924045957) |
| 20260924151000 | 20260924151000_csat_source_inventory_live.sql | Y | applied(name, db 20260924145216) |
| 20260924170000 | 20260924170000_eligibility_policy_v4_only.sql | Y | applied(name, db 20260924092020) |
| 20260925032757 | 20260925032757_source_get_round3_sources.sql | Y | applied(version) |
| 20260925053055 | 20260925053055_source_get_round4_pd_sources.sql | Y | applied(version) |
| 20260925090000 | 20260925090000_csat_source_pipeline_live.sql | Y | applied(name, db 20260924154748) |
| 20260925093000 | 20260925093000_csat_learner_state.sql | Y | applied(name, db 20260924151501) |
| 20260925093100 | 20260925093100_funnel_allow_csat_continuity.sql | Y | applied(name, db 20260924151509) |
| 20260925100000 | 20260925100000_csat_source_pipeline_live_fix_pending.sql | Y | applied(name, db 20260924233604) |
| 20260925120000 | 20260925120000_csat_items_public_hide_stem.sql | Y | NOT_APPLIED |
| 20260926130000 | 20260926130000_video_request_supersede_restore.sql | Y | applied(name, db 20260926035521) |
| 20260927153152 | 20260927153152_csat_exams_hakpyeong.sql | Y | applied(version) |
| 20260927161216 | 20260927161216_csat_items_public_restore_authenticated_select.sql | Y | applied(version) |
| 20260927172604 | 20260927172604_csat_items_public_rehide_stem.sql | Y | applied(version) |
| 20260928120000 | 20260928120000_knowledge_registry.sql | Y | applied(name, db 20260927171741) |
| 20260928130000 | 20260928130000_knowledge_evidence_invariants.sql | Y | applied(name, db 20260927182512) |
| 20260928140000 | 20260928140000_knowledge_evidence_concurrency.sql | Y | applied(name, db 20260928005032) |
| 20260928140054 | 20260928140054_csat_hakpyeong_hold_self_reviewed.sql | Y | applied(version) |
| 20260928141215 | 20260928141215_csat_hakpyeong_independent_review_gate.sql | Y | applied(version) |
| 20260928141253 | 20260928141253_csat_hakpyeong_gate_hygiene.sql | Y | applied(version) |
| 20260928143924 | 20260928143924_csat_hakpyeong_rereview_link.sql | Y | applied(version) |
| 20260928150000 | 20260928150000_knowledge_regrade_locks_items.sql | Y | applied(name, db 20260928130226) |
| 20260928152323 | 20260928152323_csat_item_units.sql | Y | applied(version) |
| 20260930190349 | 20260930190349_csat_review_stamp_at_reveal.sql | Y | applied(version) |
| 20260930203522 | 20260930203522_csat_review_ledgers.sql | Y | applied(version) |
| 20261001062641 | 20261001062641_csat_review_prechecks_input_hash.sql | Y | applied(version) |
| 20261001101635 | 20261001101635_csat_scope_type_reports_coverage.sql | Y | applied(version) |
| 20261001110017 | 20261001110017_csat_hakpyeong_learner_exposure.sql | Y | applied(version) |
| 20261001120000 | 20261001120000_knowledge_evidence_version.sql | Y | applied(name, db 20260930190511) |
| 20261001130000 | 20261001130000_knowledge_evidence_observed.sql | Y | applied(name, db 20261001004031) |
| 20261001150000 | 20261001150000_csat_diagnosis_mvp.sql | Y | applied(name, db 20261001054511) |
| 20261001160000 | 20261001160000_funnel_allow_csat_diagnosis.sql | Y | applied(name, db 20261001063447) |
| 20261001170000 | 20261001170000_csat_diagnosis_atomic_writes.sql | Y | applied(name, db 20261001065734) |
| 20261001180000 | 20261001180000_csat_dx_snapshot_once_per_session.sql | Y | applied(name, db 20261001095541) |
| 20261002060000 | 20261002060000_csat_type_reports_scope_pk.sql | Y | applied(name, db 20261002125415) |
| 20261002120000 | 20261002120000_csat_map.sql | Y | applied(name, db 20261002093959) |
| 20261002120100 | 20261002120100_funnel_allow_csat_map.sql | Y | applied(name, db 20261002131012) |
| 20261002130000 | 20261002130000_csat_map_item_rate_ledger.sql | Y | applied(name, db 20261002130915) |
| 20261003230000 | 20261003230000_csat_error_evidence.sql | Y | applied(version) |
| 20261004030405 | 20261004030405_csat_review_ledger_atomic.sql | Y | applied(version) |
| 20261004030412 | 20261004030412_csat_drain_runs_search_path.sql | Y | applied(version) |
| 20261004030416 | 20261004030416_csat_blind_protocol_holds.sql | Y | applied(version) |
| 20261004234255 | 20261004234255_csat_chart_review_assets.sql | Y | applied(version) |
| 20261005130000 | 20261005130000_csat_ec_pilot_evidence.sql | Y | applied(version) |
| 20261005140000 | 20261005140000_csat_ec_taxonomy_v01_restore.sql | Y | applied(version) |
| 20261005150000 | 20261005150000_csat_ec_capture_support.sql | Y | applied(version) |
| 20261005170000 | 20261005170000_csat_ec_reveal_gate.sql | Y | applied(version) |
| 20261008120000 | 20261008120000_knowledge_vnext.sql | Y | applied(version) |
| 20261008140000 | 20261008140000_knowledge_review_cascade_guard.sql | Y | applied(version) |
| 20261008144206 | 20261008144206_knowledge_release_approval.sql | Y | applied(version) |
| 20261008150000 | 20261008150000_knowledge_statement_review_fix.sql | Y | applied(version) |
| 20261008160000 | 20261008160000_learning_sessions_integrated.sql | Y | applied(version) |
| 20261008170000 | 20261008170000_knowledge_trial_evidence_guard.sql | Y | applied(version) |
| 20261008180000 | 20261008180000_learning_help_timing.sql | Y | applied(version) |
| 20261008190000 | 20261008190000_learning_records_append_only.sql | Y | applied(version) |
| 20261009100000 | 20261009100000_learning_cross_session_help.sql | Y | applied(version) |
| 20261010034932 | 20261010034932_learning_decisions.sql | Y | applied(version) |
| 20261010180218 | 20261010180218_map_v4_plan.sql | Y | applied(version) |
| 20261010180916 | 20261010180916_map_v4_append_only_search_path.sql | Y | applied(version) |
| 20261010181834 | 20261010181834_map_v4_plan_conflict_code.sql | Y | applied(version) |
| 20261014091841 | 20261014091841_funnel_allow_csat_meaning.sql | Y | applied(version) |
| 20261017200000 | 20261017200000_factory_i1_db1_supply_foundation.sql | Y | applied(version) |
| 20261018120000 | 20261018120000_workspace_supply_c_annotation_binding.sql | Y | applied(version) |
| 20261018120100 | 20261018120100_r5_delivery_g2_binding.sql | Y | applied(version) |
| 20261020063000 | 20261020063000_factory_product_order_lineage_v1.sql | Y | applied(version) |
| 20261021175340 | 20261021175340_learning_outcomes_ai_factory_activation_approved_20261022.sql | **N** | applied(version) |
| 20261023020321 | 20261023020321_csat_item_response_stats.sql | **N** | applied(version) |
| 20261023043453 | 20261023043453_csat_goal_budget.sql | **N** | applied(version) |
| 20261023061401 | 20261023061401_csat_goal_budget_conflict.sql | **N** | applied(version) |
| 20261023082930 | 20261023082930_csat_goal_final_assessment.sql | **N** | applied(version) |
| 20261024025906 | 20261024025906_funnel_events_csat_summary.sql | **N** | applied(version) |
| 20261025094450 | 20261025094450_lcp_story_s3_schema.sql | **N** | applied(version) |
| 20261025143031 | 20261025143031_lcp_story_s5_reader_context.sql | **N** | applied(version) |
| 20261026110732 | 20261026110732_lcp_story_u1_guidance.sql | **N** | applied(version) |
| 20261026235109 | 20261026235109_lcp_story_w2_context_notes.sql | **N** | applied(version) |
| 20261027201035 | 20261027201035_r0_article_practice_items_lincoln.sql | **N** | applied(version) |
| 20261027201103 | 20261027201103_r0_submit_article_practice.sql | **N** | applied(version) |
| 20261028015035 | 20261028015035_fit_trial_telemetry_events.sql | **N** | applied(version) |
| 20261028115511 | 20261028115511_grass_r0_apply_v3.sql | **N** | applied(version) |
| 20261028225815 | 20261028225815_article_practice_availability.sql | **N** | applied(version) |
| 20261029030948 | 20261029030948_story_unit_activity.sql | **N** | applied(version) |
| 20261029035740 | 20261029035740_voa_getter_add_title_item.sql | **N** | applied(version) |
| 20261031111609 | 20261031111609_csat_map_management.sql | **N** | applied(version) |
| 20261101033834 | 20261101033834_dishup_reviewed_article_practice_two_items_20261101.sql | **N** | applied(version) |
| 20261101235535 | 20261101235535_r0_reading_goal_revision.sql | **N** | applied(version) |
| 20261102131541 | 20261102131541_r0_practice_goal_binding_t0424.sql | **N** | applied(version) |
| 20261102131644 | 20261102131644_r0_article_feedback_receipt_t0502.sql | **N** | applied(version) |
| 20261103135034 | 20261103135034_t0195_chapter_quiz_submit_grade_r4.sql | **N** | applied(version) |
| 20261105012545 | 20261105012545_t0195_revoke_legacy_chapter_quiz_rpc.sql | **N** | applied(version) |
| - | _pending_authored_ai_review.sql | **N** | NOT_APPLIED |
| - | _pending_authored_supply.sql | Y | NOT_APPLIED |
| - | _pending_csat_map_management.sql | **N** | NOT_APPLIED |
| - | _pending_factory_dcp_admission.sql | **N** | NOT_APPLIED |
| - | _pending_factory_dcp_learning.sql | **N** | NOT_APPLIED |
| - | _pending_grade_dcp_underline_choice.sql | Y | NOT_APPLIED |
| - | _pending_lcp_story_s3_quarantine.sql | **N** | NOT_APPLIED |
| - | _pending_lcp_story_u1_guidance.sql | **N** | NOT_APPLIED |
| - | _pending_lcp_story_u1_guidance_recovery.sql | **N** | NOT_APPLIED |
| - | _pending_lcp_story_w2_context_notes.sql | **N** | NOT_APPLIED |
| - | _pending_lcp_story_w2_context_notes_recovery.sql | **N** | NOT_APPLIED |
| - | _pending_pd_comic_pick_stable.sql | Y | NOT_APPLIED |
| - | _pending_reindex_lav_word_key.sql | Y | NOT_APPLIED |
| - | _pending_source_lesson_reflection.sql | **N** | NOT_APPLIED |
| - | _pending_source_lesson_repair_receipt.sql | **N** | NOT_APPLIED |
| - | _pending_spelling_canonical.sql | Y | NOT_APPLIED |
| - | _pending_textbook_practice_publish_gate.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_b_delta_i0.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_b_orders.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_c_qualification.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_i1_d3_lineage.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_i1_partial.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_i1_rollback.sql | Y | NOT_APPLIED |
| - | _pending_workspace_supply_i1_safety.sql | Y | NOT_APPLIED |
