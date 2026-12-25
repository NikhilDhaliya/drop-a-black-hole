# A black hole that leaks away: sources, choices, errors

Code: `src/physics/hawking.ts`, written for this project. No code was copied. Tests: `tests/hawking.test.mjs`. Predicted by accepted theory, never seen.

## The numbers
| What | Source | Value, error |
|---|---|---|
| Power of light, gravity waves, light spin-1/2 particles | Page 1976, Phys. Rev. D 13, 198, read in his [thesis](https://thesis.caltech.edu/7179/) (eq. 26 to 30), more digits in Page 2013 [1301.4995](https://arxiv.org/abs/1301.4995) eq. 1 | 3.3638e-5, 3.836e-6 and 4.092e-5 (one state) of ħc⁶/(GM)² |
| The same, worked out again here from the wave equations | ours: Regge-Wheeler and Dirac equations, all angles, summed over energy | 3.3639e-5, 3.8367e-6, 4.0916e-5: within 0.02% of Page. Spin 0: 7.439e-5, 0.24% above the value in Ukwatta et al. |
| Particles with mass | ours: the same equations with mass, for spin 1/2 and 0. Heavy spin 1 (W, Z): the curve of spin 1/2, moved | For mass = Planck mass² / hole mass Page 2013 quotes 1.5e-8 of the power without mass, we get 3.6e-8; the simple limit of falling bullets gives 3.4e-8. Not explained; far too small to matter |
| Charged particles leak 3% less | Page 1977, through Ukwatta et al. 2016 [1510.04372](https://arxiv.org/abs/1510.04372) | |
| Masses of particles | [Particle Data Group 2024](https://pdg.lbl.gov/2024/tables/contents_tables.html) | errors do not matter here |
| Neutrinos | steps 7.49e-5 and 2.51e-3 eV²: NuFIT 6.0 [2410.05380](https://arxiv.org/abs/2410.05380) | the lightest is not known; we take 0.001 eV. If it had no mass at all, holes like stars would lose three times as much and live a third as long |
| Quarks and gluons | free above about 0.3 GeV: MacGibbon & Webber, through Carr et al. 2010 [0912.5297](https://arxiv.org/abs/0912.5297) (0.25 to 0.3) | how pions hand over to quarks is ours. Leaving quarks out makes a hole of 5e11 kg live 8% longer, leaving pions out too 16% |
| Glow of the sky | 2.7255 ± 0.0006 K: Fixsen 2009 [0911.1955](https://arxiv.org/abs/0911.1955) | |
| Growth of space | Planck 2018 [1807.06209](https://arxiv.org/abs/1807.06209), dark energy that never changes | |
| Gamma rays of the last 100 seconds | fit in Ukwatta et al. 2016, eq. 31 to 37 | 15%. Summed over the last second: 1.7e30 above 1 GeV; an older fit they quote (Bugaev et al.) gives 2.6e30 |
| Searches | none found: fewer than 181 a year in a cube of one parsec, LHAASO 2025 [2505.24586](https://arxiv.org/abs/2505.24586); 3,400: HAWC 2020 [1911.04356](https://arxiv.org/abs/1911.04356) | |
| G, ħ, k, c | CODATA 2018 | |

## Checks
| | Published | Here |
|---|---|---|
| Life of one Sun, light and gravity waves only | 1.159e67 years (Page 2013) | 1.159e67 |
| Loss at 1 TeV | 8.0e17 kg³/s (Ukwatta) | 7.95e17 |
| at 1 GeV | 6.6e17 | 6.0e17: they switch each particle on at once, we let it come in slowly |
| Mass, heat one second before the end | 1.3e6 kg, 7.8 TeV | 1.34e6 kg, 7.9 TeV |
| Hole that ends today | 5.00 ± 0.04 (MacGibbon et al. 2008 [0709.2380](https://arxiv.org/abs/0709.2380)), 5.1 (Carr et al.), 5.3 (a 2024 paper) × 10^11 kg | 5.29 × 10^11 kg |
| Hole as warm as the sky | - | 4.50e22 kg; loses as much as it gains at 5.04e22 kg, 0.7 of the Moon |

The simple formula of a plain black ball that sends out light only gives 2.1e67 years for one Sun; the better number, used everywhere in the app (also at the end of `cosmos.ts`), is 1.16e67.

## The picture
A hole this hot shines in gamma rays. Its true visible light is nothing at all: 1e-45 watts one second before the end. So brightness (`level`, squeezed by logarithm) is a translation and must be called that.
`rgb` is the true colour of the little visible light, from the filtered spectrum and the eye curves of CIE 1931: bluer than a glowing body of the same heat, because long waves hardly get out.

## Left out
- Turning and charge: both leak away earlier (Page 1976, 1977). Heavy holes in space do turn; theirs is a different and faster loss of energy.
- Particles not yet found. More kinds would make the end faster and brighter: twice the kinds, half the time.
- Below 2e-8 kg (Planck mass) no known theory works. What remains, if anything, is not known, nor what happens to what fell in.
- Gas and dust falling in, and cosmic neutrinos and gravity waves as food. For a hole like a star, gas would add far more than the glow of the sky.
- Whether the matter it sends out near the end forms a hot cloud round the hole: MacGibbon, Carr & Page 2008 say no.
