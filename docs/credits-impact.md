# Something hits Earth

- Formulas: Collins, G. S., Melosh, H. J. and Marcus, R. A. 2005, "Earth Impact Effects Program", Meteoritics & Planetary Science 40, 817-840. Read in the paper; the numbers in `src/physics/impact.ts` are its equation numbers. `tests/impact.test.mjs` repeats its table 6 (its debris is 10 to 15% and its years 13 to 20% off its own equations; close to the largest hit its blast is 1.7 times lower than its own equation 54).
- Equation (20) is misprinted in the paper (a bracket is missing). It was worked out again by hand: 3 (4 + (l/H)^2) e^(z/H) + 6 e^(2z/H) - 16 e^(3z/2H) - 3 (l/H)^2 - 2.
- Added here: bursts higher than 550 m for one kiloton lie outside the bomb tests. There the blast falls with the straight distance from the burst, by equation (54). Both agree within 4% where they meet. The first windows break at 500 Pa (Popova and others 2013, Chelyabinsk; Gi and Brown 2018, arXiv 1802.07299).
- Checked against what happened: Chelyabinsk 2013 (Brown and others 2013: 19 m, 19 km/s, 18 degrees, about 500 kilotons, strongest at 27 to 33 km): the formulas give 0.51 megatons at 31 km with 3,300 kg per m3. First broken windows: 53 to 57 km here; in truth up to about 120 km along the path. Arizona: 1.2 km wide.
- Dinosaurs: 15 km, 20 km/s, 60 degrees, from the north-east (Collins and others 2020, Nature Communications 11, 1480: 45 to 60 degrees, from the north-east; they use 17 km at 12 km/s). Size and speed are not known well.
- Apophis: 375 m on average (ESA), 12.6 km/s if it ever hit; it passes on 13 April 2029, 32,000 km above the ground, and no hit is possible for at least a hundred years.
- Tunguska: 50 to 60 m, 3 to 15 megatons, 5 to 10 km up in the literature; taken as 60 m, 15 km/s, 45 degrees.
- Above 1e27 J (only 100 km rocks at high speed): boiling away the top 200 m of all seas takes about 2e26 J, and a part of the energy goes elsewhere. Sleep, Zahnle, Kasting and Morowitz 1989, Nature 342, 139: such hits end life near the surface, and only what lives deep down could survive.
- Maps: NASA Blue Marble (shaded relief and sea floor), public domain, from NASA GIBS by `tools/maps.py`: 1,800 km across, true distances and directions from the middle.
- Left out: waves of the sea (disputed), soot and climate (told in words only), the turning of Earth while debris flies, casualties.
- Chosen for the eye: shapes and colours of fire and dust, the light of day, few clouds near the place, the rock drawn larger than it is.
