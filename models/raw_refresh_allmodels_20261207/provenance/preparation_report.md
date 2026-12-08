# EEG dataset preparation report

## Summary

- Total CSV files inspected: **57**
- Eligible recordings: **34**
- Excluded recordings: **23**
- Delimiter distribution: {'comma': 1, 'semicolon': 56}
- Rows with a field count different from their header: **231** (231 had all 19 EEG positions recoverable by header position).
- Sampling frequency: **not established**.
- Physical EEG units: **not established**.

## Exclusion reasons

- missing condition marker(s): Baseline_end, stress_start, stress_end — 1 recording(s)
- missing condition marker(s): Baseline_start, Baseline_end, stress_end — 2 recording(s)
- missing condition marker(s): Baseline_start, Baseline_end, stress_start, stress_end — 2 recording(s)
- missing condition marker(s): Baseline_start, stress_start, stress_end — 15 recording(s)
- missing condition marker(s): stress_start — 1 recording(s)
- missing condition marker(s): stress_start, stress_end — 2 recording(s)

## Annotation coverage

Markers are searched in every non-EEG field, including unnamed trailing fields. Timestamps below are preserved only when present in the original annotation text.

| File | Baseline start | Baseline end | Stress start | Stress end | Valid annotations |
|---|---|---|---|---|---|
| 260902_000147_EEG.csv | missing | missing | missing | missing | False |
| 260902_000148_EEG.csv | missing | missing | missing | missing | False |
| 260902_000150_EEG.csv | line(s) 2250: 15:52:32.457 | missing | missing | missing | False |
| aarya.csv | line(s) 2: 14:52:51.057, line(s) 26064: 14:53:43.178 | line(s) 41338: 14:54:13.729 | line(s) 48844: 14:54:28.741 | line(s) 92160: 14:55:55.377 | True |
| abhi_base_EEG.csv | missing | line(s) 2: 15:13:46.029 | missing | missing | False |
| abhi_hz_EEG.csv | line(s) 2322: 15:11:22.633 | line(s) 42128: 15:13:46.029 | line(s) 53836: 15:14:09.494 | line(s) 110442: 15:16:58.452 | True |
| ananya_d.csv | line(s) 7782: 14:40:16.716 | line(s) 30832: 14:41:02.756 | line(s) 57232: 14:41:55.615 | line(s) 101334: 14:43:23.766 | True |
| anjali.csv | line(s) 13974: 10:31:11.906 | line(s) 75576: 10:33:15.123 | line(s) 78490: 10:33:20.951 | line(s) 142380: 10:35:28.726 | True |
| anushress_om.csv | line(s) 2: 10:40:53.962 | line(s) 60824: 10:42:55.618 | line(s) 61972: 10:42:57.914 | line(s) 127770: 10:45:09.521 | True |
| Chaitanya.csv | line(s) 2250: 15:15:57.792 | line(s) 32588: 15:16:58.402 | line(s) 34232: 15:17:01.690 | line(s) 108884: 15:19:31.010 | True |
| Divyansh.csv | line(s) 2198: 15:05:52.259 | line(s) 20562: 15:06:28.993 | line(s) 25354: 15:06:38.577 | line(s) 149356: 15:10:46.579 | True |
| Hema2.csv | line(s) 5614: 15:32:53.334 | line(s) 64676: 15:34:51.526 | line(s) 66420: 15:34:55.014 | line(s) 110870: 15:36:23.853 | True |
| Hema_sunkad.csv | missing | missing | line(s) 2: 11:09:58.032 | missing | False |
| Herabase_EEG.csv | missing | line(s) 2: 13:32:31.703 | missing | missing | False |
| Heraraga_EEG.csv | line(s) 4948: 13:30:41.999 | line(s) 59800: 13:32:31.703 | line(s) 64684: 13:32:41.474 | line(s) 64054: 13:32:40.214, line(s) 131722: 13:34:55.608 | True |
| KanavR.csv | line(s) 2298: 13:17:28.389 | line(s) 32426: 13:18:28.660 | line(s) 41020: 13:18:45.795 | line(s) 79138: 13:20:02.025 | True |
| kushal_base_EEG.csv | missing | line(s) 2: 15:32:54.352 | missing | missing | False |
| kushal_raga_EEG.csv | line(s) 1808: 15:30:49.824 | line(s) 64086: 15:32:54.352 | line(s) 64864: 15:32:55.908 | line(s) 126126: 15:34:58.417 | True |
| MadanR.csv | line(s) 1590: 13:58:09.265 | line(s) 31372: 13:59:08.823 | line(s) 42648: 13:59:31.383 | line(s) 89494: 14:01:05.072 | True |
| Madhusudhan.csv | line(s) 2538: 12:24:06.900 | line(s) 17904: 12:24:37.579 | line(s) 37016: 12:25:15.858 | line(s) 114698: 12:27:51.174 | True |
| ManojaS.csv | line(s) 4630: 12:49:58.209 | line(s) 33610: 12:50:56.121 | line(s) 39548: 12:51:07.997 | line(s) 84692: 12:52:38.290 | True |
| Meghamam.csv | missing | line(s) 71868: 16:41:07.907 | missing | missing | False |
| nandita_baseline_EEG.csv | missing | line(s) 2: 13:20:01.578 | missing | missing | False |
| nandita_raga_EEG.csv | line(s) 2610: 13:17:57.787 | line(s) 64528: 13:20:01.578 | line(s) 66572: 13:20:05.666 | line(s) 130692: 13:22:13.907 | True |
| neha_baseline_EEG.csv | missing | line(s) 2: 13:06:42.283 | missing | missing | False |
| neha_raga_EEG.csv | line(s) 2496: 13:04:37.566 | line(s) 64854: 13:06:42.283 | line(s) 65904: 13:06:44.383 | line(s) 153222: 13:09:39.027 | True |
| Nikita_halli.csv | missing | missing | line(s) 2: 12:10:44.207 | missing | False |
| NithinG.csv | line(s) 1640: 13:38:03.214 | line(s) 29780: 13:38:59.465 | line(s) 32274: 13:39:04.432 | line(s) 73974: 13:40:27.846 | True |
| parthana_baseline.csv | missing | line(s) 2: 11:16:36.343 | missing | missing | False |
| parthana_om.csv | line(s) 2192: 11:14:29.591 | line(s) 65596: 11:16:36.343 | line(s) 71074: 11:16:47.305 | line(s) 136732: 11:18:58.676, line(s) 201860: 11:21:18.592 | True |
| PavitraH.csv | line(s) 2: 12:05:50.202, line(s) 86916: 12:08:43.987, line(s) 89812: 12:08:49.779 | line(s) 20960: 12:06:32.070, line(s) 129616: 12:10:09.390 | line(s) 22206: 12:06:34.562 | line(s) 60652: 12:07:51.461 | True |
| prateek_base_EEG.csv | missing | line(s) 2: 15:24:34.483 | missing | missing | False |
| prateek_om_EEG.csv | line(s) 2354: 15:22:32.540 | line(s) 63348: 15:24:34.483 | line(s) 64446: 15:24:36.679 | line(s) 129634: 15:26:47.063 | True |
| PrathamS.csv | line(s) 3994: 13:28:28.589 | line(s) 30102: 13:29:20.810 | line(s) 72434: 13:30:45.474 | line(s) 75726: 13:30:52.058 | True |
| Rajeshwari.csv | line(s) 3122: 11:35:24.130 | line(s) 14334: 11:35:46.504 | missing | line(s) 120424: 11:39:18.693 | False |
| raksha_base_EEG.csv | missing | line(s) 2: 14:00:41.056 | missing | missing | False |
| raksha_om_EEG.csv | line(s) 1698: 13:58:33.770 | line(s) 65346: 14:00:41.056 | line(s) 66640: 14:00:43.644, line(s) 135478: 14:03:41.327 | line(s) 136016: 14:03:42.403 | True |
| ram_om_EEG.csv | line(s) 1648: 14:55:44.927 | line(s) 73318: 14:58:08.230 | line(s) 74318: 14:58:10.230 | line(s) 139714: 15:00:21.036 | True |
| rambase_EEG.csv | missing | line(s) 2: 14:58:08.230 | missing | missing | False |
| ravindra.csv | line(s) 3416: 10:18:38.883 | line(s) 69476: 10:20:50.997 | line(s) 72118: 10:20:56.229 | line(s) 137880: 10:23:07.754 | True |
| RukminiBase.csv | missing | line(s) 2: 13:51:59.563 | missing | missing | False |
| RukminiOm.csv | line(s) 2162: 13:49:56.798 | line(s) 63576: 13:51:59.563 | line(s) 64624: 13:52:01.659 | line(s) 129672: 13:54:11.752 | True |
| sanjivini_baseline_EEG.csv | missing | line(s) 2: 14:19:11.382 | missing | missing | False |
| sanjivini_hz_EEG.csv | line(s) 4424: 14:17:09.426 | line(s) 65402: 14:19:11.382 | line(s) 66666: 14:19:13.910 | line(s) 139874: 14:21:40.331, line(s) 202322: 14:23:45.228 | True |
| shreeshK.csv | line(s) 1702: 14:15:29.929 | line(s) 33856: 14:16:34.251 | line(s) 38646: 14:16:43.831 | line(s) 73096: 14:17:52.719 | True |
| shreyansh_baseline_EEG.csv | missing | line(s) 2: 11:37:29.426 | missing | missing | False |
| shreyansh_hz_EEG.csv | line(s) 1730: 11:35:26.948 | line(s) 62970: 11:37:29.426 | line(s) 64012: 11:37:31.510 | line(s) 128582: 11:39:40.602 | True |
| ShreyaPBase.csv | missing | line(s) 2: 13:42:40.003 | missing | missing | False |
| ShreyaPRaga.csv | line(s) 2348: 13:40:43.688 | line(s) 60474: 13:42:40.003 | line(s) 66610: 13:42:52.275 | line(s) 121000: 13:44:41.059 | True |
| SnehalShetty.csv | line(s) 2: 15:44:22.536 | line(s) 20816: 15:45:04.162 | line(s) 22362: 15:45:07.254 | line(s) 117148: 15:48:16.877 | True |
| sumangala_baseline_EEG.csv | line(s) 3394: 11:07:18.357 | line(s) 65146: 11:09:21.857 | missing | missing | False |
| sumangala_om_EEG.csv | line(s) 2790: 10:59:00.412 | line(s) 63846: 11:01:02.459 | line(s) 64672: 11:01:04.111 | line(s) 127926: 11:03:10.622 | True |
| VAISHNAVI.csv | line(s) 2: 11:14:34.984 | line(s) 9544: 11:14:54.068 | missing | missing | False |
| vasavi_naik.csv | line(s) 2: 12:25:43.048 | line(s) 60568: 12:27:44.183 | line(s) 64180: 12:30:48.433 | line(s) 131680: 12:33:03.438 | True |
| vedanth_baseline_EEG.csv | missing | line(s) 2: 11:27:33.852 | missing | missing | False |
| vedanth_hz_EEG.csv | line(s) 2: 11:25:29.621 | line(s) 62092: 11:27:33.852 | line(s) 63574: 11:27:36.816 | line(s) 127150: 11:29:43.900 | True |
| YashS.csv | line(s) 3320: 13:45:56.090 | line(s) 39986: 13:47:09.436 | line(s) 60516: 13:47:50.432, line(s) 138714: 13:50:26.839 | line(s) 101656: 13:49:12.720, line(s) 139314: 13:50:28.039 | True |

## Row-width problems

Rows are numbered by physical source-file line. Normalization used the channel positions declared in the header and retained every valid EEG sample. Any unrecoverable row excludes its full recording.

- **260902_000147_EEG.csv**: line 2 (29 fields vs 28; recovered); line 4444 (29 fields vs 28; recovered); line 35342 (29 fields vs 28; recovered); line 40832 (29 fields vs 28; recovered)
- **260902_000148_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **260902_000150_EEG.csv**: line 2 (29 fields vs 28; recovered); line 2250 (29 fields vs 28; recovered)
- **aarya.csv**: line 2 (29 fields vs 28; recovered); line 26064 (29 fields vs 28; recovered); line 41338 (29 fields vs 28; recovered); line 48844 (29 fields vs 28; recovered); line 92160 (29 fields vs 28; recovered)
- **abhi_base_EEG.csv**: line 2 (31 fields vs 28; recovered)
- **abhi_hz_EEG.csv**: line 2 (29 fields vs 28; recovered); line 2322 (29 fields vs 28; recovered); line 42044 (30 fields vs 28; recovered); line 42128 (31 fields vs 28; recovered); line 53836 (29 fields vs 28; recovered); line 86396 (29 fields vs 28; recovered); line 86404 (29 fields vs 28; recovered); line 86438 (31 fields vs 28; recovered); line 110442 (29 fields vs 28; recovered)
- **ananya_d.csv**: line 2 (29 fields vs 28; recovered); line 1398 (29 fields vs 28; recovered); line 2448 (29 fields vs 28; recovered); line 3322 (29 fields vs 28; recovered); line 7782 (29 fields vs 28; recovered); line 30832 (29 fields vs 28; recovered); line 57232 (29 fields vs 28; recovered); line 101334 (29 fields vs 28; recovered)
- **anjali.csv**: line 2 (29 fields vs 28; recovered); line 13974 (29 fields vs 28; recovered); line 75576 (29 fields vs 28; recovered); line 78490 (29 fields vs 28; recovered); line 142380 (29 fields vs 28; recovered)
- **anushress_om.csv**: line 2 (29 fields vs 28; recovered); line 60824 (29 fields vs 28; recovered); line 61972 (29 fields vs 28; recovered); line 127770 (29 fields vs 28; recovered)
- **Chaitanya.csv**: line 2 (29 fields vs 28; recovered); line 2250 (29 fields vs 28; recovered); line 32588 (29 fields vs 28; recovered); line 34232 (29 fields vs 28; recovered); line 108884 (29 fields vs 28; recovered)
- **Divyansh.csv**: line 2 (29 fields vs 28; recovered); line 2198 (29 fields vs 28; recovered); line 20562 (29 fields vs 28; recovered); line 25354 (29 fields vs 28; recovered); line 149356 (29 fields vs 28; recovered)
- **Hema2.csv**: line 2 (29 fields vs 28; recovered); line 5614 (29 fields vs 28; recovered); line 64676 (29 fields vs 28; recovered); line 66420 (29 fields vs 28; recovered); line 110870 (29 fields vs 28; recovered)
- **Hema_sunkad.csv**: line 2 (29 fields vs 28; recovered); line 73512 (29 fields vs 28; recovered)
- **Herabase_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **Heraraga_EEG.csv**: line 2 (29 fields vs 28; recovered); line 4948 (29 fields vs 28; recovered); line 59800 (29 fields vs 28; recovered); line 64054 (29 fields vs 28; recovered); line 64684 (29 fields vs 28; recovered); line 131722 (29 fields vs 28; recovered)
- **KanavR.csv**: line 2 (29 fields vs 28; recovered); line 2298 (29 fields vs 28; recovered); line 32426 (29 fields vs 28; recovered); line 41020 (29 fields vs 28; recovered); line 79138 (29 fields vs 28; recovered)
- **kushal_base_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **kushal_raga_EEG.csv**: line 2 (29 fields vs 28; recovered); line 1808 (29 fields vs 28; recovered); line 64086 (29 fields vs 28; recovered); line 64864 (29 fields vs 28; recovered); line 126126 (29 fields vs 28; recovered)
- **MadanR.csv**: line 2 (29 fields vs 28; recovered); line 1590 (29 fields vs 28; recovered); line 31372 (29 fields vs 28; recovered); line 42648 (29 fields vs 28; recovered); line 89494 (29 fields vs 28; recovered); line 117260 (29 fields vs 28; recovered)
- **Madhusudhan.csv**: line 2 (29 fields vs 28; recovered); line 2538 (29 fields vs 28; recovered); line 17904 (29 fields vs 28; recovered); line 37016 (29 fields vs 28; recovered); line 114698 (29 fields vs 28; recovered)
- **ManojaS.csv**: line 2 (29 fields vs 28; recovered); line 4630 (29 fields vs 28; recovered); line 33610 (29 fields vs 28; recovered); line 39548 (29 fields vs 28; recovered); line 84692 (29 fields vs 28; recovered)
- **Meghamam.csv**: line 2 (29 fields vs 28; recovered); line 17476 (30 fields vs 28; recovered); line 38972 (29 fields vs 28; recovered); line 71868 (29 fields vs 28; recovered); line 76612 (29 fields vs 28; recovered); line 119784 (29 fields vs 28; recovered); line 121894 (29 fields vs 28; recovered)
- **nandita_baseline_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **nandita_raga_EEG.csv**: line 2 (29 fields vs 28; recovered); line 2610 (29 fields vs 28; recovered); line 64528 (29 fields vs 28; recovered); line 66572 (29 fields vs 28; recovered); line 130692 (29 fields vs 28; recovered); line 169564 (29 fields vs 28; recovered); line 171534 (29 fields vs 28; recovered); line 174298 (32 fields vs 28; recovered)
- **neha_baseline_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **neha_raga_EEG.csv**: line 2 (29 fields vs 28; recovered); line 2496 (29 fields vs 28; recovered); line 64854 (29 fields vs 28; recovered); line 65904 (29 fields vs 28; recovered); line 153222 (29 fields vs 28; recovered)
- **Nikita_halli.csv**: line 2 (29 fields vs 28; recovered)
- **NithinG.csv**: line 2 (29 fields vs 28; recovered); line 1640 (29 fields vs 28; recovered); line 29780 (29 fields vs 28; recovered); line 32274 (29 fields vs 28; recovered); line 73974 (29 fields vs 28; recovered)
- **parthana_baseline.csv**: line 2 (29 fields vs 28; recovered)
- **parthana_om.csv**: line 2 (29 fields vs 28; recovered); line 2192 (29 fields vs 28; recovered); line 65596 (29 fields vs 28; recovered); line 71074 (29 fields vs 28; recovered); line 136732 (29 fields vs 28; recovered); line 201860 (29 fields vs 28; recovered)
- **PavitraH.csv**: line 2 (29 fields vs 28; recovered); line 20960 (29 fields vs 28; recovered); line 22206 (29 fields vs 28; recovered); line 60652 (29 fields vs 28; recovered); line 86916 (29 fields vs 28; recovered); line 89812 (29 fields vs 28; recovered); line 129616 (29 fields vs 28; recovered)
- **prateek_base_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **prateek_om_EEG.csv**: line 2 (29 fields vs 28; recovered); line 2354 (29 fields vs 28; recovered); line 63348 (29 fields vs 28; recovered); line 64446 (29 fields vs 28; recovered); line 129634 (29 fields vs 28; recovered)
- **PrathamS.csv**: line 2 (29 fields vs 28; recovered); line 3994 (29 fields vs 28; recovered); line 30102 (29 fields vs 28; recovered); line 72434 (29 fields vs 28; recovered); line 75726 (29 fields vs 28; recovered)
- **Rajeshwari.csv**: line 2 (29 fields vs 28; recovered); line 3122 (29 fields vs 28; recovered); line 14334 (29 fields vs 28; recovered); line 120424 (29 fields vs 28; recovered)
- **raksha_base_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **raksha_om_EEG.csv**: line 2 (29 fields vs 28; recovered); line 1698 (29 fields vs 28; recovered); line 65346 (29 fields vs 28; recovered); line 66640 (29 fields vs 28; recovered); line 115918 (30 fields vs 28; recovered); line 122436 (29 fields vs 28; recovered); line 135478 (29 fields vs 28; recovered); line 136016 (29 fields vs 28; recovered)
- **ram_om_EEG.csv**: line 2 (29 fields vs 28; recovered); line 1648 (29 fields vs 28; recovered); line 73318 (29 fields vs 28; recovered); line 74318 (29 fields vs 28; recovered); line 139714 (29 fields vs 28; recovered)
- **rambase_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **ravindra.csv**: line 2 (29 fields vs 28; recovered); line 3416 (29 fields vs 28; recovered); line 69476 (29 fields vs 28; recovered); line 72118 (29 fields vs 28; recovered); line 137880 (29 fields vs 28; recovered)
- **RukminiBase.csv**: line 2 (29 fields vs 28; recovered)
- **RukminiOm.csv**: line 2 (29 fields vs 28; recovered); line 2162 (29 fields vs 28; recovered); line 63576 (29 fields vs 28; recovered); line 64624 (29 fields vs 28; recovered); line 129672 (29 fields vs 28; recovered)
- **sanjivini_baseline_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **sanjivini_hz_EEG.csv**: line 2 (29 fields vs 28; recovered); line 550 (29 fields vs 28; recovered); line 4424 (29 fields vs 28; recovered); line 65402 (29 fields vs 28; recovered); line 66666 (29 fields vs 28; recovered); line 139874 (29 fields vs 28; recovered); line 202322 (29 fields vs 28; recovered)
- **shreeshK.csv**: line 2 (29 fields vs 28; recovered); line 1702 (29 fields vs 28; recovered); line 33856 (29 fields vs 28; recovered); line 38646 (29 fields vs 28; recovered); line 73096 (29 fields vs 28; recovered)
- **shreyansh_baseline_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **shreyansh_hz_EEG.csv**: line 2 (29 fields vs 28; recovered); line 1730 (29 fields vs 28; recovered); line 62970 (29 fields vs 28; recovered); line 64012 (29 fields vs 28; recovered); line 128582 (29 fields vs 28; recovered)
- **ShreyaPBase.csv**: line 2 (29 fields vs 28; recovered)
- **ShreyaPRaga.csv**: line 2 (29 fields vs 28; recovered); line 2348 (29 fields vs 28; recovered); line 60474 (29 fields vs 28; recovered); line 66610 (29 fields vs 28; recovered); line 121000 (29 fields vs 28; recovered)
- **SnehalShetty.csv**: line 2 (29 fields vs 28; recovered); line 20816 (29 fields vs 28; recovered); line 22362 (29 fields vs 28; recovered); line 117148 (29 fields vs 28; recovered)
- **sumangala_baseline_EEG.csv**: line 2 (29 fields vs 28; recovered); line 3394 (29 fields vs 28; recovered); line 65146 (29 fields vs 28; recovered)
- **sumangala_om_EEG.csv**: line 2 (29 fields vs 28; recovered); line 2790 (29 fields vs 28; recovered); line 63846 (29 fields vs 28; recovered); line 64672 (29 fields vs 28; recovered); line 127926 (29 fields vs 28; recovered)
- **vasavi_naik.csv**: line 2 (29 fields vs 28; recovered); line 60568 (29 fields vs 28; recovered); line 62368 (29 fields vs 28; recovered); line 64180 (29 fields vs 28; recovered); line 131680 (29 fields vs 28; recovered); line 133378 (29 fields vs 28; recovered); line 160326 (29 fields vs 28; recovered); line 176882 (29 fields vs 28; recovered); line 226714 (29 fields vs 28; recovered)
- **vedanth_baseline_EEG.csv**: line 2 (29 fields vs 28; recovered)
- **vedanth_hz_EEG.csv**: line 2 (29 fields vs 28; recovered); line 62092 (29 fields vs 28; recovered); line 63574 (29 fields vs 28; recovered); line 127150 (29 fields vs 28; recovered)
- **YashS.csv**: line 2 (29 fields vs 28; recovered); line 3320 (29 fields vs 28; recovered); line 39986 (29 fields vs 28; recovered); line 60516 (29 fields vs 28; recovered); line 101656 (29 fields vs 28; recovered); line 138714 (29 fields vs 28; recovered); line 139314 (29 fields vs 28; recovered)

## Final participant lists

### Included

- aarya
- abhi_hz_EEG
- ananya_d
- anjali
- anushress_om
- Chaitanya
- Divyansh
- Hema2
- Heraraga_EEG
- KanavR
- kushal_raga_EEG
- MadanR
- Madhusudhan
- ManojaS
- nandita_raga_EEG
- neha_raga_EEG
- NithinG
- parthana_om
- PavitraH
- prateek_om_EEG
- PrathamS
- raksha_om_EEG
- ram_om_EEG
- ravindra
- RukminiOm
- sanjivini_hz_EEG
- shreeshK
- shreyansh_hz_EEG
- ShreyaPRaga
- SnehalShetty
- sumangala_om_EEG
- vasavi_naik
- vedanth_hz_EEG
- YashS

### Excluded

- **260902_000147_EEG**: missing condition marker(s): Baseline_start, Baseline_end, stress_start, stress_end
- **260902_000148_EEG**: missing condition marker(s): Baseline_start, Baseline_end, stress_start, stress_end
- **260902_000150_EEG**: missing condition marker(s): Baseline_end, stress_start, stress_end
- **abhi_base_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **Hema_sunkad**: missing condition marker(s): Baseline_start, Baseline_end, stress_end
- **Herabase_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **kushal_base_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **Meghamam**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **nandita_baseline_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **neha_baseline_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **Nikita_halli**: missing condition marker(s): Baseline_start, Baseline_end, stress_end
- **parthana_baseline**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **prateek_base_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **Rajeshwari**: missing condition marker(s): stress_start
- **raksha_base_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **rambase_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **RukminiBase**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **sanjivini_baseline_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **shreyansh_baseline_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **ShreyaPBase**: missing condition marker(s): Baseline_start, stress_start, stress_end
- **sumangala_baseline_EEG**: missing condition marker(s): stress_start, stress_end
- **VAISHNAVI**: missing condition marker(s): stress_start, stress_end
- **vedanth_baseline_EEG**: missing condition marker(s): Baseline_start, stress_start, stress_end

## Scope and readiness

Eligible files contain exactly the 19 requested numeric EEG columns, in original sample order, with no invalid EEG values, and explicit occurrences of all four condition markers. Auxiliary fields and annotations are not copied into the normalized EEG CSVs; original annotation text and source line/timestamp metadata are stored in `annotation_metadata.json`. This selection does not validate clinical stress, establish the sampling frequency or physical units, or confirm Mitsar device/streaming details. No filtering or model training was performed.
