select count(*) filter (where evidence ? 'play_phonics_island') ev, count(*) filter (where source='play_curriculum') pc, count(*) total from dictionary_kid_core
