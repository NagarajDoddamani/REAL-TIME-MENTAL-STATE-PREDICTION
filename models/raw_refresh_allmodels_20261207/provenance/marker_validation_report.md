# Condition marker validation report

- Participants inspected: **57**
- Marker-valid for windowing: **27**
- Blocked for missing, duplicate, invalid-order, out-of-bounds, or overlapping markers: **30**
- Marker row mapping: source physical line minus 2 gives zero-based sample index (one header line).
- Intervals use the half-open convention [start marker sample, end marker sample).
- Annotation timestamps are preserved verbatim; they are not used to infer sampling frequency or duration.

| Participant | Baseline interval (samples) | Stress interval (samples) | Status | Details |
|---|---:|---:|---|---|
| 260902_000147_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing Baseline_end; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| 260902_000148_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing Baseline_end; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| 260902_000150_EEG | unresolved | unresolved | blocked | missing Baseline_end; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| aarya | unresolved | [48842, 92158) | blocked | duplicate Baseline_start at source lines [2, 26064]; manual review required |
| abhi_base_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| abhi_hz_EEG | [2320, 42126) | [53834, 110440) | valid | — |
| ananya_d | [7780, 30830) | [57230, 101332) | valid | — |
| anjali | [13972, 75574) | [78488, 142378) | valid | — |
| anushress_om | [0, 60822) | [61970, 127768) | valid | — |
| Chaitanya | [2248, 32586) | [34230, 108882) | valid | — |
| Divyansh | [2196, 20560) | [25352, 149354) | valid | — |
| Hema2 | [5612, 64674) | [66418, 110868) | valid | — |
| Hema_sunkad | unresolved | unresolved | blocked | missing Baseline_start; missing Baseline_end; missing stress_end; recording is not eligible in dataset manifest |
| Herabase_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| Heraraga_EEG | [4946, 59798) | unresolved | blocked | duplicate stress_end at source lines [64054, 131722]; manual review required |
| KanavR | [2296, 32424) | [41018, 79136) | valid | — |
| kushal_base_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| kushal_raga_EEG | [1806, 64084) | [64862, 126124) | valid | — |
| MadanR | [1588, 31370) | [42646, 89492) | valid | — |
| Madhusudhan | [2536, 17902) | [37014, 114696) | valid | — |
| ManojaS | [4628, 33608) | [39546, 84690) | valid | — |
| Meghamam | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| nandita_baseline_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| nandita_raga_EEG | [2608, 64526) | [66570, 130690) | valid | — |
| neha_baseline_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| neha_raga_EEG | [2494, 64852) | [65902, 153220) | valid | — |
| Nikita_halli | unresolved | unresolved | blocked | missing Baseline_start; missing Baseline_end; missing stress_end; recording is not eligible in dataset manifest |
| NithinG | [1638, 29778) | [32272, 73972) | valid | — |
| parthana_baseline | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| parthana_om | [2190, 65594) | unresolved | blocked | duplicate stress_end at source lines [136732, 201860]; manual review required |
| PavitraH | unresolved | [22204, 60650) | blocked | duplicate Baseline_start at source lines [2, 86916, 89812]; manual review required; duplicate Baseline_end at source lines [20960, 129616]; manual review required |
| prateek_base_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| prateek_om_EEG | [2352, 63346) | [64444, 129632) | valid | — |
| PrathamS | [3992, 30100) | [72432, 75724) | valid | — |
| Rajeshwari | [3120, 14332) | unresolved | blocked | missing stress_start; recording is not eligible in dataset manifest |
| raksha_base_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| raksha_om_EEG | [1696, 65344) | unresolved | blocked | duplicate stress_start at source lines [66640, 135478]; manual review required |
| ram_om_EEG | [1646, 73316) | [74316, 139712) | valid | — |
| rambase_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| ravindra | [3414, 69474) | [72116, 137878) | valid | — |
| RukminiBase | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| RukminiOm | [2160, 63574) | [64622, 129670) | valid | — |
| sanjivini_baseline_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| sanjivini_hz_EEG | [4422, 65400) | unresolved | blocked | duplicate stress_end at source lines [139874, 202322]; manual review required |
| shreeshK | [1700, 33854) | [38644, 73094) | valid | — |
| shreyansh_baseline_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| shreyansh_hz_EEG | [1728, 62968) | [64010, 128580) | valid | — |
| ShreyaPBase | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| ShreyaPRaga | [2346, 60472) | [66608, 120998) | valid | — |
| SnehalShetty | [0, 20814) | [22360, 117146) | valid | — |
| sumangala_baseline_EEG | [3392, 65144) | unresolved | blocked | missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| sumangala_om_EEG | [2788, 63844) | [64670, 127924) | valid | — |
| VAISHNAVI | [0, 9542) | unresolved | blocked | missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| vasavi_naik | [0, 60566) | [64178, 131678) | valid | — |
| vedanth_baseline_EEG | unresolved | unresolved | blocked | missing Baseline_start; missing stress_start; missing stress_end; recording is not eligible in dataset manifest |
| vedanth_hz_EEG | [0, 62090) | [63572, 127148) | valid | — |
| YashS | [3318, 39984) | unresolved | blocked | duplicate stress_start at source lines [60516, 138714]; manual review required; duplicate stress_end at source lines [101656, 139314]; manual review required |

## Marker evidence

### 260902_000147_EEG

- Baseline_start: missing
- Baseline_end: missing
- stress_start: missing
- stress_end: missing

### 260902_000148_EEG

- Baseline_start: missing
- Baseline_end: missing
- stress_start: missing
- stress_end: missing

### 260902_000150_EEG

- Baseline_start: line 2250 / sample 2248; timestamp=15:52:32.457; text='15:52:32.457 Baseline_start'
- Baseline_end: missing
- stress_start: missing
- stress_end: missing

### aarya

- Baseline_start: line 2 / sample 0; timestamp=14:52:51.057; text='14:52:51.057 Baseline_start'; line 26064 / sample 26062; timestamp=14:53:43.178; text='14:53:43.178 Baseline_start'
- Baseline_end: line 41338 / sample 41336; timestamp=14:54:13.729; text='14:54:13.729 Baseline_end'
- stress_start: line 48844 / sample 48842; timestamp=14:54:28.741; text='14:54:28.741 stress_start'
- stress_end: line 92160 / sample 92158; timestamp=14:55:55.377; text='14:55:55.377 stress_end'

### abhi_base_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=15:13:46.029; text='15:13:46.029 Baseline_end'
- stress_start: missing
- stress_end: missing

### abhi_hz_EEG

- Baseline_start: line 2322 / sample 2320; timestamp=15:11:22.633; text='15:11:22.633 Baseline_start'
- Baseline_end: line 42128 / sample 42126; timestamp=15:13:46.029; text='15:13:46.029 Baseline_end'
- stress_start: line 53836 / sample 53834; timestamp=15:14:09.494; text='15:14:09.494 stress_start'
- stress_end: line 110442 / sample 110440; timestamp=15:16:58.452; text='15:16:58.452 stress_end'

### ananya_d

- Baseline_start: line 7782 / sample 7780; timestamp=14:40:16.716; text='14:40:16.716 Baseline_start'
- Baseline_end: line 30832 / sample 30830; timestamp=14:41:02.756; text='14:41:02.756 Baseline_end'
- stress_start: line 57232 / sample 57230; timestamp=14:41:55.615; text='14:41:55.615 stress_start'
- stress_end: line 101334 / sample 101332; timestamp=14:43:23.766; text='14:43:23.766 stress_end'

### anjali

- Baseline_start: line 13974 / sample 13972; timestamp=10:31:11.906; text='10:31:11.906 Baseline_start'
- Baseline_end: line 75576 / sample 75574; timestamp=10:33:15.123; text='10:33:15.123 Baseline_end'
- stress_start: line 78490 / sample 78488; timestamp=10:33:20.951; text='10:33:20.951 stress_start'
- stress_end: line 142380 / sample 142378; timestamp=10:35:28.726; text='10:35:28.726 stress_end'

### anushress_om

- Baseline_start: line 2 / sample 0; timestamp=10:40:53.962; text='10:40:53.962 Baseline_start'
- Baseline_end: line 60824 / sample 60822; timestamp=10:42:55.618; text='10:42:55.618 Baseline_end'
- stress_start: line 61972 / sample 61970; timestamp=10:42:57.914; text='10:42:57.914 stress_start'
- stress_end: line 127770 / sample 127768; timestamp=10:45:09.521; text='10:45:09.521 stress_end'

### Chaitanya

- Baseline_start: line 2250 / sample 2248; timestamp=15:15:57.792; text='15:15:57.792 Baseline_start'
- Baseline_end: line 32588 / sample 32586; timestamp=15:16:58.402; text='15:16:58.402 Baseline_end'
- stress_start: line 34232 / sample 34230; timestamp=15:17:01.690; text='15:17:01.690 stress_start'
- stress_end: line 108884 / sample 108882; timestamp=15:19:31.010; text='15:19:31.010 stress_end'

### Divyansh

- Baseline_start: line 2198 / sample 2196; timestamp=15:05:52.259; text='15:05:52.259 Baseline_start'
- Baseline_end: line 20562 / sample 20560; timestamp=15:06:28.993; text='15:06:28.993 Baseline_end'
- stress_start: line 25354 / sample 25352; timestamp=15:06:38.577; text='15:06:38.577 stress_start'
- stress_end: line 149356 / sample 149354; timestamp=15:10:46.579; text='15:10:46.579 stress_end'

### Hema2

- Baseline_start: line 5614 / sample 5612; timestamp=15:32:53.334; text='15:32:53.334 Baseline_start'
- Baseline_end: line 64676 / sample 64674; timestamp=15:34:51.526; text='15:34:51.526 Baseline_end'
- stress_start: line 66420 / sample 66418; timestamp=15:34:55.014; text='15:34:55.014 stress_start'
- stress_end: line 110870 / sample 110868; timestamp=15:36:23.853; text='15:36:23.853 stress_end'

### Hema_sunkad

- Baseline_start: missing
- Baseline_end: missing
- stress_start: line 2 / sample 0; timestamp=11:09:58.032; text='11:09:58.032 stress_start'
- stress_end: missing

### Herabase_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=13:32:31.703; text='13:32:31.703 Baseline_end'
- stress_start: missing
- stress_end: missing

### Heraraga_EEG

- Baseline_start: line 4948 / sample 4946; timestamp=13:30:41.999; text='13:30:41.999 Baseline_start'
- Baseline_end: line 59800 / sample 59798; timestamp=13:32:31.703; text='13:32:31.703 Baseline_end'
- stress_start: line 64684 / sample 64682; timestamp=13:32:41.474; text='13:32:41.474 stress_start'
- stress_end: line 64054 / sample 64052; timestamp=13:32:40.214; text='13:32:40.214 stress_end'; line 131722 / sample 131720; timestamp=13:34:55.608; text='13:34:55.608 stress_end'

### KanavR

- Baseline_start: line 2298 / sample 2296; timestamp=13:17:28.389; text='13:17:28.389 Baseline_start'
- Baseline_end: line 32426 / sample 32424; timestamp=13:18:28.660; text='13:18:28.660 Baseline_end'
- stress_start: line 41020 / sample 41018; timestamp=13:18:45.795; text='13:18:45.795 stress_start'
- stress_end: line 79138 / sample 79136; timestamp=13:20:02.025; text='13:20:02.025 stress_end'

### kushal_base_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=15:32:54.352; text='15:32:54.352 Baseline_end'
- stress_start: missing
- stress_end: missing

### kushal_raga_EEG

- Baseline_start: line 1808 / sample 1806; timestamp=15:30:49.824; text='15:30:49.824 Baseline_start'
- Baseline_end: line 64086 / sample 64084; timestamp=15:32:54.352; text='15:32:54.352 Baseline_end'
- stress_start: line 64864 / sample 64862; timestamp=15:32:55.908; text='15:32:55.908 stress_start'
- stress_end: line 126126 / sample 126124; timestamp=15:34:58.417; text='15:34:58.417 stress_end'

### MadanR

- Baseline_start: line 1590 / sample 1588; timestamp=13:58:09.265; text='13:58:09.265 Baseline_start'
- Baseline_end: line 31372 / sample 31370; timestamp=13:59:08.823; text='13:59:08.823 Baseline_end'
- stress_start: line 42648 / sample 42646; timestamp=13:59:31.383; text='13:59:31.383 stress_start'
- stress_end: line 89494 / sample 89492; timestamp=14:01:05.072; text='14:01:05.072 stress_end'

### Madhusudhan

- Baseline_start: line 2538 / sample 2536; timestamp=12:24:06.900; text='12:24:06.900 Baseline_start'
- Baseline_end: line 17904 / sample 17902; timestamp=12:24:37.579; text='12:24:37.579 Baseline_end'
- stress_start: line 37016 / sample 37014; timestamp=12:25:15.858; text='12:25:15.858 stress_start'
- stress_end: line 114698 / sample 114696; timestamp=12:27:51.174; text='12:27:51.174 stress_end'

### ManojaS

- Baseline_start: line 4630 / sample 4628; timestamp=12:49:58.209; text='12:49:58.209 Baseline_start'
- Baseline_end: line 33610 / sample 33608; timestamp=12:50:56.121; text='12:50:56.121 Baseline_end'
- stress_start: line 39548 / sample 39546; timestamp=12:51:07.997; text='12:51:07.997 stress_start'
- stress_end: line 84692 / sample 84690; timestamp=12:52:38.290; text='12:52:38.290 stress_end'

### Meghamam

- Baseline_start: missing
- Baseline_end: line 71868 / sample 71866; timestamp=16:41:07.907; text='16:41:07.907 Baseline_end'
- stress_start: missing
- stress_end: missing

### nandita_baseline_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=13:20:01.578; text='13:20:01.578 Baseline_end'
- stress_start: missing
- stress_end: missing

### nandita_raga_EEG

- Baseline_start: line 2610 / sample 2608; timestamp=13:17:57.787; text='13:17:57.787 Baseline_start'
- Baseline_end: line 64528 / sample 64526; timestamp=13:20:01.578; text='13:20:01.578 Baseline_end'
- stress_start: line 66572 / sample 66570; timestamp=13:20:05.666; text='13:20:05.666 stress_start'
- stress_end: line 130692 / sample 130690; timestamp=13:22:13.907; text='13:22:13.907 stress_end'

### neha_baseline_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=13:06:42.283; text='13:06:42.283 Baseline_end'
- stress_start: missing
- stress_end: missing

### neha_raga_EEG

- Baseline_start: line 2496 / sample 2494; timestamp=13:04:37.566; text='13:04:37.566 Baseline_start'
- Baseline_end: line 64854 / sample 64852; timestamp=13:06:42.283; text='13:06:42.283 Baseline_end'
- stress_start: line 65904 / sample 65902; timestamp=13:06:44.383; text='13:06:44.383 stress_start'
- stress_end: line 153222 / sample 153220; timestamp=13:09:39.027; text='13:09:39.027 stress_end'

### Nikita_halli

- Baseline_start: missing
- Baseline_end: missing
- stress_start: line 2 / sample 0; timestamp=12:10:44.207; text='12:10:44.207 stress_start'
- stress_end: missing

### NithinG

- Baseline_start: line 1640 / sample 1638; timestamp=13:38:03.214; text='13:38:03.214 Baseline_start'
- Baseline_end: line 29780 / sample 29778; timestamp=13:38:59.465; text='13:38:59.465 Baseline_end'
- stress_start: line 32274 / sample 32272; timestamp=13:39:04.432; text='13:39:04.432 stress_start'
- stress_end: line 73974 / sample 73972; timestamp=13:40:27.846; text='13:40:27.846 stress_end'

### parthana_baseline

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=11:16:36.343; text='11:16:36.343 Baseline_end'
- stress_start: missing
- stress_end: missing

### parthana_om

- Baseline_start: line 2192 / sample 2190; timestamp=11:14:29.591; text='11:14:29.591 Baseline_start'
- Baseline_end: line 65596 / sample 65594; timestamp=11:16:36.343; text='11:16:36.343 Baseline_end'
- stress_start: line 71074 / sample 71072; timestamp=11:16:47.305; text='11:16:47.305 stress_start'
- stress_end: line 136732 / sample 136730; timestamp=11:18:58.676; text='11:18:58.676 stress_end'; line 201860 / sample 201858; timestamp=11:21:18.592; text='11:21:18.592 stress_end'

### PavitraH

- Baseline_start: line 2 / sample 0; timestamp=12:05:50.202; text='12:05:50.202 Baseline_start'; line 86916 / sample 86914; timestamp=12:08:43.987; text='12:08:43.987 Baseline_start'; line 89812 / sample 89810; timestamp=12:08:49.779; text='12:08:49.779 Baseline_start'
- Baseline_end: line 20960 / sample 20958; timestamp=12:06:32.070; text='12:06:32.070 Baseline_end'; line 129616 / sample 129614; timestamp=12:10:09.390; text='12:10:09.390 Baseline_end'
- stress_start: line 22206 / sample 22204; timestamp=12:06:34.562; text='12:06:34.562 stress_start'
- stress_end: line 60652 / sample 60650; timestamp=12:07:51.461; text='12:07:51.461 stress_end'

### prateek_base_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=15:24:34.483; text='15:24:34.483 Baseline_end'
- stress_start: missing
- stress_end: missing

### prateek_om_EEG

- Baseline_start: line 2354 / sample 2352; timestamp=15:22:32.540; text='15:22:32.540 Baseline_start'
- Baseline_end: line 63348 / sample 63346; timestamp=15:24:34.483; text='15:24:34.483 Baseline_end'
- stress_start: line 64446 / sample 64444; timestamp=15:24:36.679; text='15:24:36.679 stress_start'
- stress_end: line 129634 / sample 129632; timestamp=15:26:47.063; text='15:26:47.063 stress_end'

### PrathamS

- Baseline_start: line 3994 / sample 3992; timestamp=13:28:28.589; text='13:28:28.589 Baseline_start'
- Baseline_end: line 30102 / sample 30100; timestamp=13:29:20.810; text='13:29:20.810 Baseline_end'
- stress_start: line 72434 / sample 72432; timestamp=13:30:45.474; text='13:30:45.474 stress_start'
- stress_end: line 75726 / sample 75724; timestamp=13:30:52.058; text='13:30:52.058 stress_end'

### Rajeshwari

- Baseline_start: line 3122 / sample 3120; timestamp=11:35:24.130; text='11:35:24.130 Baseline_start'
- Baseline_end: line 14334 / sample 14332; timestamp=11:35:46.504; text='11:35:46.504 Baseline_end'
- stress_start: missing
- stress_end: line 120424 / sample 120422; timestamp=11:39:18.693; text='11:39:18.693 stress_end'

### raksha_base_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=14:00:41.056; text='14:00:41.056 Baseline_end'
- stress_start: missing
- stress_end: missing

### raksha_om_EEG

- Baseline_start: line 1698 / sample 1696; timestamp=13:58:33.770; text='13:58:33.770 Baseline_start'
- Baseline_end: line 65346 / sample 65344; timestamp=14:00:41.056; text='14:00:41.056 Baseline_end'
- stress_start: line 66640 / sample 66638; timestamp=14:00:43.644; text='14:00:43.644 stress_start'; line 135478 / sample 135476; timestamp=14:03:41.327; text='14:03:41.327 stress_start'
- stress_end: line 136016 / sample 136014; timestamp=14:03:42.403; text='14:03:42.403 stress_end'

### ram_om_EEG

- Baseline_start: line 1648 / sample 1646; timestamp=14:55:44.927; text='14:55:44.927 Baseline_start'
- Baseline_end: line 73318 / sample 73316; timestamp=14:58:08.230; text='14:58:08.230 Baseline_end'
- stress_start: line 74318 / sample 74316; timestamp=14:58:10.230; text='14:58:10.230 stress_start'
- stress_end: line 139714 / sample 139712; timestamp=15:00:21.036; text='15:00:21.036 stress_end'

### rambase_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=14:58:08.230; text='14:58:08.230 Baseline_end'
- stress_start: missing
- stress_end: missing

### ravindra

- Baseline_start: line 3416 / sample 3414; timestamp=10:18:38.883; text='10:18:38.883 Baseline_start'
- Baseline_end: line 69476 / sample 69474; timestamp=10:20:50.997; text='10:20:50.997 Baseline_end'
- stress_start: line 72118 / sample 72116; timestamp=10:20:56.229; text='10:20:56.229 stress_start'
- stress_end: line 137880 / sample 137878; timestamp=10:23:07.754; text='10:23:07.754 stress_end'

### RukminiBase

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=13:51:59.563; text='13:51:59.563 Baseline_end'
- stress_start: missing
- stress_end: missing

### RukminiOm

- Baseline_start: line 2162 / sample 2160; timestamp=13:49:56.798; text='13:49:56.798 Baseline_start'
- Baseline_end: line 63576 / sample 63574; timestamp=13:51:59.563; text='13:51:59.563 Baseline_end'
- stress_start: line 64624 / sample 64622; timestamp=13:52:01.659; text='13:52:01.659 stress_start'
- stress_end: line 129672 / sample 129670; timestamp=13:54:11.752; text='13:54:11.752 stress_end'

### sanjivini_baseline_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=14:19:11.382; text='14:19:11.382 Baseline_end'
- stress_start: missing
- stress_end: missing

### sanjivini_hz_EEG

- Baseline_start: line 4424 / sample 4422; timestamp=14:17:09.426; text='14:17:09.426 Baseline_start'
- Baseline_end: line 65402 / sample 65400; timestamp=14:19:11.382; text='14:19:11.382 Baseline_end'
- stress_start: line 66666 / sample 66664; timestamp=14:19:13.910; text='14:19:13.910 stress_start'
- stress_end: line 139874 / sample 139872; timestamp=14:21:40.331; text='14:21:40.331 stress_end'; line 202322 / sample 202320; timestamp=14:23:45.228; text='14:23:45.228 stress_end'

### shreeshK

- Baseline_start: line 1702 / sample 1700; timestamp=14:15:29.929; text='14:15:29.929 Baseline_start'
- Baseline_end: line 33856 / sample 33854; timestamp=14:16:34.251; text='14:16:34.251 Baseline_end'
- stress_start: line 38646 / sample 38644; timestamp=14:16:43.831; text='14:16:43.831 stress_start'
- stress_end: line 73096 / sample 73094; timestamp=14:17:52.719; text='14:17:52.719 stress_end'

### shreyansh_baseline_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=11:37:29.426; text='11:37:29.426 Baseline_end'
- stress_start: missing
- stress_end: missing

### shreyansh_hz_EEG

- Baseline_start: line 1730 / sample 1728; timestamp=11:35:26.948; text='11:35:26.948 Baseline_start'
- Baseline_end: line 62970 / sample 62968; timestamp=11:37:29.426; text='11:37:29.426 Baseline_end'
- stress_start: line 64012 / sample 64010; timestamp=11:37:31.510; text='11:37:31.510 stress_start'
- stress_end: line 128582 / sample 128580; timestamp=11:39:40.602; text='11:39:40.602 stress_end'

### ShreyaPBase

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=13:42:40.003; text='13:42:40.003 Baseline_end'
- stress_start: missing
- stress_end: missing

### ShreyaPRaga

- Baseline_start: line 2348 / sample 2346; timestamp=13:40:43.688; text='13:40:43.688 Baseline_start'
- Baseline_end: line 60474 / sample 60472; timestamp=13:42:40.003; text='13:42:40.003 Baseline_end'
- stress_start: line 66610 / sample 66608; timestamp=13:42:52.275; text='13:42:52.275 stress_start'
- stress_end: line 121000 / sample 120998; timestamp=13:44:41.059; text='13:44:41.059 stress_end'

### SnehalShetty

- Baseline_start: line 2 / sample 0; timestamp=15:44:22.536; text='15:44:22.536 Baseline_start'
- Baseline_end: line 20816 / sample 20814; timestamp=15:45:04.162; text='15:45:04.162 Baseline_end'
- stress_start: line 22362 / sample 22360; timestamp=15:45:07.254; text='15:45:07.254 stress_start'
- stress_end: line 117148 / sample 117146; timestamp=15:48:16.877; text='15:48:16.877 stress_end'

### sumangala_baseline_EEG

- Baseline_start: line 3394 / sample 3392; timestamp=11:07:18.357; text='11:07:18.357 Baseline_start'
- Baseline_end: line 65146 / sample 65144; timestamp=11:09:21.857; text='11:09:21.857 Baseline_end'
- stress_start: missing
- stress_end: missing

### sumangala_om_EEG

- Baseline_start: line 2790 / sample 2788; timestamp=10:59:00.412; text='10:59:00.412 Baseline_start'
- Baseline_end: line 63846 / sample 63844; timestamp=11:01:02.459; text='11:01:02.459 Baseline_end'
- stress_start: line 64672 / sample 64670; timestamp=11:01:04.111; text='11:01:04.111 stress_start'
- stress_end: line 127926 / sample 127924; timestamp=11:03:10.622; text='11:03:10.622 stress_end'

### VAISHNAVI

- Baseline_start: line 2 / sample 0; timestamp=11:14:34.984; text='11:14:34.984 Baseline_start'
- Baseline_end: line 9544 / sample 9542; timestamp=11:14:54.068; text='11:14:54.068 Baseline_end'
- stress_start: missing
- stress_end: missing

### vasavi_naik

- Baseline_start: line 2 / sample 0; timestamp=12:25:43.048; text='12:25:43.048 Baseline_start'
- Baseline_end: line 60568 / sample 60566; timestamp=12:27:44.183; text='12:27:44.183 Baseline_end'
- stress_start: line 64180 / sample 64178; timestamp=12:30:48.433; text='12:30:48.433 stress_start'
- stress_end: line 131680 / sample 131678; timestamp=12:33:03.438; text='12:33:03.438 stress_end'

### vedanth_baseline_EEG

- Baseline_start: missing
- Baseline_end: line 2 / sample 0; timestamp=11:27:33.852; text='11:27:33.852 Baseline_end'
- stress_start: missing
- stress_end: missing

### vedanth_hz_EEG

- Baseline_start: line 2 / sample 0; timestamp=11:25:29.621; text='11:25:29.621 Baseline_start'
- Baseline_end: line 62092 / sample 62090; timestamp=11:27:33.852; text='11:27:33.852 Baseline_end'
- stress_start: line 63574 / sample 63572; timestamp=11:27:36.816; text='11:27:36.816 stress_start'
- stress_end: line 127150 / sample 127148; timestamp=11:29:43.900; text='11:29:43.900 stress_end'

### YashS

- Baseline_start: line 3320 / sample 3318; timestamp=13:45:56.090; text='13:45:56.090 Baseline_start'
- Baseline_end: line 39986 / sample 39984; timestamp=13:47:09.436; text='13:47:09.436 Baseline_end'
- stress_start: line 60516 / sample 60514; timestamp=13:47:50.432; text='13:47:50.432 stress_start'; line 138714 / sample 138712; timestamp=13:50:26.839; text='13:50:26.839 stress_start'
- stress_end: line 101656 / sample 101654; timestamp=13:49:12.720; text='13:49:12.720 stress_end'; line 139314 / sample 139312; timestamp=13:50:28.039; text='13:50:28.039 stress_end'
