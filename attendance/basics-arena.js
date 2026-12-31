/*
  My Ascend — Basics Rhythm Arena v2 (ICSE Classes 7, 8 & 9 Maths & Science Fun)
  ------------------------------------------------------------------------------
  Zero-dependency, zero-external-file interactive 8-beat rhythm challenge.
  - 75 CISCE/ICSE-verified foundation questions (25 Maths, 25 Physics, 25 Chemistry)
    independently audited with Opus & Codex for zero ambiguity and exact wording
  - Two 4-beat musical phrases (4 + 4 equalizer) with pure Web Audio API pentatonic
    marimba chimes, Safari/mobile-safe master gain, and round-end melody replay
  - Shuffled options per beat, balanced adaptive deck, exact round-missed replay,
    direct contextual links to the 3 Ascend Essential Basics PDFs on any slip,
    card-scoped keyboard shortcuts (1–4 / A–D), and isolated Staff Preview mode
  - Saved privately per student in localStorage (never touches Code.gs or cloud data)
*/
window.ASCEND_BASICS_ARENA = (() => {
  'use strict';

  const ROUND_SIZE = 8;
  const RHYTHM_BONUS_SEC = 12;
  const BEAT_TAP_GUARD_MS = 220;

  // 75 strictly verified ICSE Classes 7–9 Foundation items:
  // s: 'maths' | 'physics' | 'chemistry', tag: short concept pill, q: prompt, opts: [4], ans: 0..3, why: 1-line micro-fix
  const BANK = [
    // ================= MATHEMATICS BASICS (25) =================
    {id: 'M01', s: 'maths', tag: 'Sign Rules', q: 'What is (−6) × (−4)?', opts: ['+24', '−24', '−10', '+10'], ans: 0, why: 'Multiplying two negative numbers (same signs) always gives a positive result: +24.'},
    {id: 'M02', s: 'maths', tag: 'Sign Rules', q: 'Evaluate: 12 − (−5)', opts: ['7', '−7', '17', '−17'], ans: 2, why: 'Subtracting a negative turns into addition: 12 − (−5) = 12 + 5 = 17.'},
    {id: 'M03', s: 'maths', tag: 'Powers & Brackets', q: 'Be careful with brackets! What is (−3)²?', opts: ['−9', '+9', '+6', '−6'], ans: 1, why: 'The bracket squares the minus sign too: (−3)² = (−3) × (−3) = +9 (whereas −3² = −9).'},
    {id: 'M04', s: 'maths', tag: 'Fractions', q: 'Add the fractions: 1/2 + 1/3', opts: ['2/5', '1/6', '3/5', '5/6'], ans: 3, why: 'Never add denominators directly! Use LCM 6: 3/6 + 2/6 = 5/6.'},
    {id: 'M05', s: 'maths', tag: 'Fractions', q: 'Divide: (3/4) ÷ (9/8)', opts: ['2/3', '27/32', '3/2', '1/3'], ans: 0, why: 'Multiply by the reciprocal of the second fraction: (3/4) × (8/9) = 24/36 = 2/3.'},
    {id: 'M06', s: 'maths', tag: 'BODMAS', q: 'Follow BODMAS: 20 − 4 × 3 + 2 = ?', opts: ['50', '6', '10', '20'], ans: 2, why: 'Multiply first (4 × 3 = 12), then work left to right: 20 − 12 + 2 = 8 + 2 = 10.'},
    {id: 'M07', s: 'maths', tag: 'Exponents', q: 'Simplify using laws of exponents: 2³ × 2⁴', opts: ['2¹²', '4⁷', '4¹²', '2⁷'], ans: 3, why: 'Same base multiplied → keep base 2 and add exponents: 2³⁺⁴ = 2⁷.'},
    {id: 'M08', s: 'maths', tag: 'Zero Power', q: 'Any non-zero number raised to the power 0 (such as 9⁰) equals:', opts: ['0', '1', '9', '−1'], ans: 1, why: 'By the zero-exponent law, a⁰ = 1 for every non-zero number a.'},
    {id: 'M09', s: 'maths', tag: 'Negative Power', q: 'Find the value of (2/3)⁻²:', opts: ['9/4', '−4/9', '4/9', '6/9'], ans: 0, why: 'A negative exponent flips the fraction to its reciprocal: (2/3)⁻² = (3/2)² = 9/4.'},
    {id: 'M10', s: 'maths', tag: 'Square Roots', q: 'What is √196?', opts: ['12', '13', '16', '14'], ans: 3, why: '14 × 14 = 196, so √196 = 14.'},
    {id: 'M11', s: 'maths', tag: 'Cube Roots', q: 'What is ∛216 (the cube root of 216)?', opts: ['4', '6', '8', '16'], ans: 1, why: '6 × 6 × 6 = 216, so ∛216 = 6.'},
    {id: 'M12', s: 'maths', tag: 'Like Terms', q: 'Simplify: 5x² + 3x − 2x²', opts: ['3x² + 3x', '6x³', '6x²', '8x² − 2x'], ans: 0, why: 'Combine only like terms (5x² − 2x² = 3x²); x² and x have different powers so 3x² + 3x stays separate.'},
    {id: 'M13', s: 'maths', tag: 'Brackets', q: 'Remove the bracket carefully: −(4a − 3b)', opts: ['−4a − 3b', '−4a + 3b', '4a + 3b', '4a − 3b'], ans: 1, why: 'A minus sign outside a bracket flips every sign inside: −4a + 3b.'},
    {id: 'M14', s: 'maths', tag: 'Identities', q: 'Complete the identity: (a + b)² = ?', opts: ['a² + b²', 'a² − 2ab + b²', 'a² + 2ab + b²', '2a + 2b'], ans: 2, why: 'Never forget the middle term +2ab: (a + b)² = a² + 2ab + b².'},
    {id: 'M15', s: 'maths', tag: 'Factorisation', q: 'Factorise using difference of two squares: x² − 25', opts: ['(x − 5)²', '(x + 5)²', 'x(x − 25)', '(x + 5)(x − 5)'], ans: 3, why: 'a² − b² = (a + b)(a − b), so x² − 5² = (x + 5)(x − 5).'},
    {id: 'M16', s: 'maths', tag: 'Identities', q: 'Expand: (2x − 3)²', opts: ['4x² − 9', '4x² − 6x + 9', '4x² − 12x + 9', '2x² − 12x + 9'], ans: 2, why: '(2x)² − 2(2x)(3) + 3² = 4x² − 12x + 9.'},
    {id: 'M17', s: 'maths', tag: 'Common Factor', q: 'Factorise completely: 6x² − 9x', opts: ['3x(2x − 3)', '3(2x² − 3)', '6x(x − 3)', '−3x'], ans: 0, why: 'Pull out the highest common factor 3x from both terms: 3x(2x − 3).'},
    {id: 'M18', s: 'maths', tag: 'Linear Equations', q: 'Solve for x: 3x − 7 = 14', opts: ['x = 7/3', 'x = 7', 'x = 21', 'x = −7'], ans: 1, why: 'Add 7 to both sides: 3x = 14 + 7 = 21, then divide both sides by 3: x = 7.'},
    {id: 'M19', s: 'maths', tag: 'Linear Equations', q: 'Solve for x: (x / 4) + 2 = 5', opts: ['x = 3', 'x = 28', 'x = 7/4', 'x = 12'], ans: 3, why: 'Subtract 2 from both sides first: x / 4 = 3, then multiply by 4: x = 12.'},
    {id: 'M20', s: 'maths', tag: 'Percentages', q: 'Express the fraction 3/4 as a percentage:', opts: ['34%', '60%', '75%', '80%'], ans: 2, why: '(3/4) × 100% = 3 × 25% = 75%.'},
    {id: 'M21', s: 'maths', tag: 'Profit & Loss', q: 'A notebook bought for ₹ 40 is sold for ₹ 50. What is the profit percentage (on cost price)?', opts: ['10%', '20%', '40%', '25%'], ans: 3, why: 'Profit % on Cost Price (CP) = (Profit / CP) × 100% = (10 / 40) × 100% = 25%.'},
    {id: 'M22', s: 'maths', tag: 'Triangles', q: 'Two angles of a triangle are 55° and 65°. Find the third angle:', opts: ['50°', '60°', '70°', '120°'], ans: 1, why: 'Angles in a triangle add to 180°: 180° − (55° + 65°) = 180° − 120° = 60°.'},
    {id: 'M23', s: 'maths', tag: 'Pythagoras', q: 'A right triangle has perpendicular sides 3 cm and 4 cm. Its hypotenuse is:', opts: ['5 cm', '6 cm', '7 cm', '12 cm'], ans: 0, why: 'c² = 3² + 4² = 9 + 16 = 25 cm², so c = √25 = 5 cm (the 3-4-5 triple).'},
    {id: 'M24', s: 'maths', tag: 'Parallel Lines', q: 'Co-interior (allied) angles formed when a transversal cuts two parallel lines add up to:', opts: ['90°', '270°', '180°', '360°'], ans: 2, why: 'Co-interior angles on the same side of a transversal are supplementary (sum = 180°).'},
    {id: 'M25', s: 'maths', tag: 'Mensuration', q: 'Find the area of a triangle with base 10 cm and perpendicular height 6 cm:', opts: ['60 cm²', '30 cm²', '16 cm²', '32 cm²'], ans: 1, why: 'Area = ½ × base × perpendicular height = ½ × 10 × 6 = 30 cm².'},

    // ================= PHYSICS BASICS (25) =================
    {id: 'P01', s: 'physics', tag: 'SI Units', q: 'What is the SI base unit of mass?', opts: ['kilogram (kg)', 'gram (g)', 'newton (N)', 'milligram (mg)'], ans: 0, why: 'Kilogram (kg) is the SI unit of mass; newton (N) is the unit of force/weight.'},
    {id: 'P02', s: 'physics', tag: 'Speed Conversion', q: 'Convert 72 km/h into m/s:', opts: ['15 m/s', '20 m/s', '25 m/s', '7.2 m/s'], ans: 1, why: 'Multiply km/h by 5/18: 72 × (5/18) = 4 × 5 = 20 m/s.'},
    {id: 'P03', s: 'physics', tag: 'Temperature', q: 'Convert 0 °C into the Kelvin scale (to the nearest kelvin):', opts: ['0 K', '100 K', '273 K', '−273 K'], ans: 2, why: 'T(K) = t(°C) + 273.15 ≈ t(°C) + 273, so 0 °C ≈ 273 K to the nearest kelvin.'},
    {id: 'P04', s: 'physics', tag: 'Density Units', q: 'Taking the density of water as 1 g/cm³, in SI units (kg/m³) this equals:', opts: ['1 kg/m³', '100 kg/m³', '0.001 kg/m³', '1000 kg/m³'], ans: 3, why: '1 g/cm³ = 1000 kg/m³.'},
    {id: 'P05', s: 'physics', tag: 'Density', q: 'A metal block has mass 150 g and volume 50 cm³. What is its density?', opts: ['0.33 g/cm³', '3 g/cm³', '100 g/cm³', '7500 g/cm³'], ans: 1, why: 'Density ρ = mass ÷ volume = 150 g ÷ 50 cm³ = 3 g/cm³.'},
    {id: 'P06', s: 'physics', tag: 'Floating & Sinking', q: 'Why does an iron nail sink in water while a cork floats?', opts: ['Iron is heavier than all water', 'Cork has zero mass', 'Water pushes only iron down', 'Iron is denser than water while cork is less dense'], ans: 3, why: 'A body sinks when its average density exceeds water’s density, and floats when its density is lower.'},
    {id: 'P07', s: 'physics', tag: 'Relative Density', q: 'Why does Relative Density (RD) of a solid or liquid have NO unit?', opts: ['It is always equal to 1', 'It cannot be measured', 'It is a ratio of two densities', 'Units cancel only in gases'], ans: 2, why: 'RD = density of substance ÷ density of water at 4 °C; identical density units cancel out.'},
    {id: 'P08', s: 'physics', tag: 'Scalars & Vectors', q: 'Which of the following is a VECTOR quantity (has both magnitude and direction)?', opts: ['Mass', 'Time', 'Speed', 'Velocity'], ans: 3, why: 'Velocity is speed in a specified direction, making it a vector quantity.'},
    {id: 'P09', s: 'physics', tag: 'Acceleration', q: 'A cyclist speeds up uniformly in a straight line from 4 m/s to 16 m/s in 4 s. Acceleration = ?', opts: ['3 m/s²', '4 m/s²', '5 m/s²', '12 m/s²'], ans: 0, why: 'a = (v − u) / t = (16 − 4) / 4 = 12 / 4 = 3 m/s².'},
    {id: 'P10', s: 'physics', tag: 'Mass vs Weight', q: 'What is the SI unit of Weight (W = m × g)?', opts: ['kilogram (kg)', 'newton (N)', 'joule (J)', 'pascal (Pa)'], ans: 1, why: 'Weight is a gravitational force, so its SI unit is newton (N).'},
    {id: 'P11', s: 'physics', tag: 'Pressure', q: 'Average pressure on a surface is defined as:', opts: ['Thrust (perpendicular force) ÷ Area', 'Force × Area', 'Mass ÷ Volume', 'Force × Distance'], ans: 0, why: 'P = Thrust / Area (SI unit: pascal, Pa = N/m²).'},
    {id: 'P12', s: 'physics', tag: 'Everyday Physics', q: 'For the same load, why are school-bag straps made broad?', opts: ['Larger area reduces pressure on shoulders', 'Larger area increases pressure', 'To increase the bag’s weight', 'To increase friction only'], ans: 0, why: 'For the same thrust F, increasing area A in P = F / A reduces pressure on the shoulders.'},
    {id: 'P13', s: 'physics', tag: 'Pressure Numerical', q: 'A uniform thrust of 50 N acts on an area of 0.5 m². Find the pressure:', opts: ['25 Pa', '50 Pa', '100 Pa', '250 Pa'], ans: 2, why: 'P = F / A = 50 N ÷ 0.5 m² = 100 Pa.'},
    {id: 'P14', s: 'physics', tag: 'Liquid Pressure', q: 'Inside a stationary uniform liquid, hydrostatic pressure increases with:', opts: ['Surface area of the tank', 'Shape of the vessel', 'Width of the top', 'Depth below the free surface'], ans: 3, why: 'Hydrostatic pressure P = hρg depends on depth h and liquid density ρ, not vessel shape.'},
    {id: 'P15', s: 'physics', tag: 'Turning Effect', q: 'Magnitude of moment of force (torque) about a pivot equals:', opts: ['Force ÷ Area', 'Mass × Velocity', 'Force × perpendicular distance from pivot to line of action', 'Force ÷ Time'], ans: 2, why: 'Moment of force = Force × perpendicular distance from pivot to the force’s line of action (N m).'},
    {id: 'P16', s: 'physics', tag: 'Energy', q: 'The formula for translational Kinetic Energy of a body of mass m moving at speed v is:', opts: ['m g h', '½ m v', '½ m v²', 'F × t'], ans: 2, why: 'KE = ½mv² (while gravitational potential energy near Earth is PE = mgh).'},
    {id: 'P17', s: 'physics', tag: 'Kinetic Energy', q: 'If the speed of a ball of constant mass doubles, its Kinetic Energy becomes:', opts: ['2 times', '4 times', 'Half', 'Unchanged'], ans: 1, why: 'Because v is squared in KE = ½mv², doubling v at constant mass multiplies KE by 2² = 4.'},
    {id: 'P18', s: 'physics', tag: 'Power', q: 'A crane does 300 J of work in 10 s. What is its average power?', opts: ['30 W', '3000 W', '3 W', '310 W'], ans: 0, why: 'Average Power P = Work ÷ Time = 300 J ÷ 10 s = 30 W.'},
    {id: 'P19', s: 'physics', tag: 'Heat Transfer', q: 'Which mode of heat transfer needs NO medium and travels through vacuum?', opts: ['Conduction', 'Convection', 'Radiation', 'Evaporation'], ans: 2, why: 'Thermal radiation (like heat from the Sun) travels as electromagnetic waves without needing a medium.'},
    {id: 'P20', s: 'physics', tag: 'Reflection Trap', q: 'A ray hits a plane mirror making 30° WITH THE MIRROR SURFACE. Angle of incidence i = ?', opts: ['30°', '90°', '15°', '60°'], ans: 3, why: 'Angle of incidence is always measured from the normal (90° to mirror): i = 90° − 30° = 60°.'},
    {id: 'P21', s: 'physics', tag: 'Refraction', q: 'When an oblique ray of light enters glass from air (rarer to denser), it bends:', opts: ['Away from the normal', 'Towards the normal', 'At 90° along the surface', 'Without changing speed'], ans: 1, why: 'Light slows down in optically denser glass, so an oblique ray bends towards the normal.'},
    {id: 'P22', s: 'physics', tag: 'Sound', q: 'Sound waves CANNOT travel through:', opts: ['Steel', 'Water', 'Air', 'A vacuum'], ans: 3, why: 'Sound is a mechanical wave and needs a material medium of vibrating particles.'},
    {id: 'P23', s: 'physics', tag: 'Sound Frequency', q: 'The approximate normal audible frequency range for humans is:', opts: ['0 Hz to 20 Hz', '20,000 Hz to 100,000 Hz', '20 Hz to 20,000 Hz', '1 Hz to 100 Hz'], ans: 2, why: 'Humans typically hear between about 20 Hz and 20,000 Hz (20 kHz); above 20 kHz is ultrasound.'},
    {id: 'P24', s: 'physics', tag: 'Circuits', q: 'How are an ammeter and a voltmeter connected in a circuit?', opts: ['Ammeter in series, voltmeter in parallel', 'Both in series', 'Both in parallel', 'Ammeter in parallel, voltmeter in series'], ans: 0, why: 'Ammeter measures through-current in series; voltmeter measures potential difference across two points in parallel.'},
    {id: 'P25', s: 'physics', tag: 'Ohm’s Law', q: 'Using V = I × R, find the current when 15 V is applied across a 5 Ω resistor:', opts: ['75 A', '3 A', '10 A', '0.33 A'], ans: 1, why: 'I = V ÷ R = 15 V ÷ 5 Ω = 3 A.'},

    // ================= CHEMISTRY BASICS (25) =================
    {id: 'C01', s: 'chemistry', tag: 'Sub-Atomic Particles', q: 'Which sub-atomic particle carries a relative electric charge of −1?', opts: ['Proton', 'Neutron', 'Electron', 'Nucleus'], ans: 2, why: 'Electrons carry a −1 relative charge in shells; protons are +1 and neutrons are neutral (0).'},
    {id: 'C02', s: 'chemistry', tag: 'Atomic Structure', q: 'Sodium has atomic number Z = 11 and mass number A = 23. How many neutrons does it have?', opts: ['12', '11', '23', '34'], ans: 0, why: 'Neutrons = A − Z = 23 − 11 = 12.'},
    {id: 'C03', s: 'chemistry', tag: 'Electron Shells', q: 'What is the ground-state electronic configuration of a neutral Magnesium atom (Z = 12)?', opts: ['2, 10', '2, 8, 2', '2, 6, 4', '2, 8, 8, 2'], ans: 1, why: 'K holds 2, L holds 8, leaving 2 valence electrons in M → 2, 8, 2.'},
    {id: 'C04', s: 'chemistry', tag: 'Shell Capacity', q: 'What is the maximum number of electrons the first shell (K-shell, n = 1) can hold?', opts: ['2', '8', '18', '4'], ans: 0, why: 'By 2n², for n = 1 the K-shell holds at most 2(1)² = 2 electrons.'},
    {id: 'C05', s: 'chemistry', tag: 'Valency', q: 'Chlorine (Z = 17, configuration 2, 8, 7) has 7 valence electrons. Its usual valency (as in NaCl) is:', opts: ['7', '2', '0', '1'], ans: 3, why: 'With 7 valence electrons, Chlorine needs 8 − 7 = 1 electron to complete its octet, giving usual valency 1.'},
    {id: 'C06', s: 'chemistry', tag: 'Noble Gases', q: 'Why do Neon (2, 8) and Argon (2, 8, 8) have a valency of 0?', opts: ['They have no protons', 'They are metals', 'They already have a stable octet (8 electrons) in their valence shell', 'They lose all electrons'], ans: 2, why: 'A complete outermost octet of 8 valence electrons (or duplet in He) needs neither gain nor loss of electrons.'},
    {id: 'C07', s: 'chemistry', tag: 'Symbols', q: 'What is the chemical symbol of Potassium?', opts: ['P', 'Po', 'Pt', 'K'], ans: 3, why: 'Potassium’s symbol is K (from Latin Kalium); P is Phosphorus.'},
    {id: 'C08', s: 'chemistry', tag: 'Radicals', q: 'What is the exact formula and charge of the Sulphate ion?', opts: ['SO₃²⁻', 'SO₄²⁻', 'S²⁻', 'HSO₄⁻'], ans: 1, why: 'Sulphate is divalent SO₄²⁻ (SO₃²⁻ is sulphite, S²⁻ is sulphide).'},
    {id: 'C09', s: 'chemistry', tag: 'Radicals', q: 'Which common positive radical carries a +1 charge (valency 1)?', opts: ['NH₄⁺ (Ammonium)', 'NH₃', 'NO₃⁻ (Nitrate)', 'OH⁻ (Hydroxide)'], ans: 0, why: 'Ammonium (NH₄⁺) is the classic monovalent positive radical; NH₃ is neutral ammonia.'},
    {id: 'C10', s: 'chemistry', tag: 'Criss-Cross Formula', q: 'Using Ca²⁺ and OH⁻, what is the correct chemical formula of Calcium hydroxide?', opts: ['CaOH', 'CaOH₂', 'Ca(OH)₂', 'Ca₂OH'], ans: 2, why: 'One Ca²⁺ ion balances two OH⁻ ions (bracket multi-atom radicals when subscript ≥ 2) → Ca(OH)₂.'},
    {id: 'C11', s: 'chemistry', tag: 'Criss-Cross Formula', q: 'Combine Al³⁺ and SO₄²⁻ to write the formula of Aluminium sulphate:', opts: ['AlSO₄', 'Al₃(SO₄)₂', 'Al₂SO₄', 'Al₂(SO₄)₃'], ans: 3, why: 'Crossing valencies 3 and 2 gives Al₂(SO₄)₃.'},
    {id: 'C12', s: 'chemistry', tag: 'Criss-Cross Formula', q: 'Combine Na⁺ and CO₃²⁻ to write the formula of Sodium carbonate:', opts: ['NaCO₃', 'Na₂CO₃', 'Na(CO₃)₂', 'NaHCO₃'], ans: 1, why: 'Crossing 1 and 2 gives Na₂CO₃ (no brackets needed around CO₃ since its subscript is 1).'},
    {id: 'C13', s: 'chemistry', tag: 'Variable Valency', q: 'In Ferric chloride (Iron(III) chloride), Iron has valency 3. Its formula is:', opts: ['FeCl₃', 'FeCl₂', 'Fe₃Cl', 'FeCl'], ans: 0, why: 'Fe³⁺ and Cl⁻ cross valencies (3 and 1) to give FeCl₃ (FeCl₂ is Ferrous / Iron(II) chloride).'},
    {id: 'C14', s: 'chemistry', tag: 'Balancing Rule', q: 'When balancing a chemical equation, what must you NEVER alter?', opts: ['Front coefficients', 'Number of reactant molecules', 'Number of product molecules', 'Small subscripts inside a formula'], ans: 3, why: 'Only adjust front coefficients; changing subscripts alters the chemical substance itself!'},
    {id: 'C15', s: 'chemistry', tag: 'Balancing', q: 'Find the missing coefficient k to balance: N₂ + 3H₂ → k NH₃', opts: ['1', '2', '3', '6'], ans: 1, why: 'LHS has 2 N and 6 H atoms, which matches 2 NH₃ on the RHS.'},
    {id: 'C16', s: 'chemistry', tag: 'Diatomic Elements', q: 'Under ordinary room conditions, which of these elements exists as a diatomic molecule?', opts: ['Sodium', 'Helium', 'Oxygen', 'Carbon'], ans: 2, why: 'Oxygen exists as O₂; the 7 common diatomic elements are H₂, N₂, O₂, F₂, Cl₂, Br₂, and I₂.'},
    {id: 'C17', s: 'chemistry', tag: 'Reaction Types', q: 'Classify: CaCO₃ → CaO + CO₂↑ (on heating)', opts: ['Direct Combination', 'Decomposition', 'Displacement', 'Neutralisation'], ans: 1, why: 'One compound splitting into two simpler substances on heating is thermal decomposition.'},
    {id: 'C18', s: 'chemistry', tag: 'Reaction Types', q: 'Classify: Zn + CuSO₄(aq) → ZnSO₄(aq) + Cu(s)', opts: ['Direct Combination', 'Decomposition', 'Displacement', 'Double Decomposition'], ans: 2, why: 'More reactive Zinc displaces less reactive Copper from its aqueous salt solution.'},
    {id: 'C19', s: 'chemistry', tag: 'Reactivity Series', q: 'Why does Copper (Cu) NOT displace hydrogen gas from dilute HCl?', opts: ['Copper lies below hydrogen in the reactivity series', 'Copper is a non-metal', 'HCl contains no hydrogen', 'Copper reacts violently instead'], ans: 0, why: 'Only metals above [H] in the reactivity series displace H₂ from dilute non-oxidising acids like HCl.'},
    {id: 'C20', s: 'chemistry', tag: 'Neutralisation', q: 'Complete the neutralisation word equation: Acid + Metal Hydroxide (Base) → ______ + Water', opts: ['Hydrogen', 'Oxygen', 'Carbon dioxide', 'Salt'], ans: 3, why: 'Acid + Base → Salt + Water (for example, HCl + NaOH → NaCl + H₂O).'},
    {id: 'C21', s: 'chemistry', tag: 'Indicators', q: 'Blue litmus paper dipped in an acidic solution (such as dilute HCl) turns:', opts: ['Red', 'Blue', 'Yellow', 'Green'], ans: 0, why: 'Acids turn blue litmus red; alkalis turn red litmus blue.'},
    {id: 'C22', s: 'chemistry', tag: 'Indicators', q: 'What colour is phenolphthalein in a dilute alkaline solution like NaOH (pH ≈ 10)?', opts: ['Colourless', 'Pink', 'Yellow', 'Red-orange'], ans: 1, why: 'Phenolphthalein is colourless in acids/neutral water and turns bright pink in alkalis around pH 10.'},
    {id: 'C23', s: 'chemistry', tag: 'pH Scale', q: 'Pure neutral water at 25 °C has a pH value of:', opts: ['0', '1', '14', '7'], ans: 3, why: 'At 25 °C, pH < 7 is acidic, pH = 7 is neutral, and pH > 7 is alkaline.'},
    {id: 'C24', s: 'chemistry', tag: 'Gas Tests', q: 'Which gas ignites in air near a burning splinter with a characteristic ‘pop’ sound?', opts: ['Oxygen (O₂)', 'Carbon dioxide (CO₂)', 'Hydrogen (H₂)', 'Ammonia (NH₃)'], ans: 2, why: 'Hydrogen (H₂) mixed with air ignites with a squeaky ‘pop’ sound.'},
    {id: 'C25', s: 'chemistry', tag: 'Gas Tests', q: 'Which gas below turns freshly prepared lime water milky?', opts: ['Hydrogen (H₂)', 'Oxygen (O₂)', 'Nitrogen (N₂)', 'Carbon dioxide (CO₂)'], ans: 3, why: 'CO₂ reacts initially with Ca(OH)₂ (lime water) to form white insoluble CaCO₃.'}
  ];

  const BANK_ID_SET = new Set(BANK.map(q => q.id));

  const SUBJ_FILTERS = [
    {id: 'all', label: 'All Mix'},
    {id: 'maths', label: 'Maths'},
    {id: 'physics', label: 'Physics'},
    {id: 'chemistry', label: 'Chemistry'}
  ];

  const SUBJ_LABELS = {
    maths: 'Maths',
    physics: 'Physics',
    chemistry: 'Chemistry'
  };

  const BOOKLET_BY_SUBJ = {
    maths: {label: 'Review Maths Basics PDF \u2197', url: '../assets/notes-pdf/icse/foundation/essential-basics-of-mathematics.pdf'},
    physics: {label: 'Review Physics Basics PDF \u2197', url: '../assets/notes-pdf/icse/foundation/essential-basics-of-physics.pdf'},
    chemistry: {label: 'Review Chemistry Basics PDF \u2197', url: '../assets/notes-pdf/icse/foundation/essential-basics-of-chemistry.pdf'}
  };

  // C major pentatonic scale (C5, D5, E5, G5, A5, C6, D6, E6)
  const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];

  let audioCtx = null;
  let masterGain = null;

  function withRunningAudio(enabled, cb) {
    if (!enabled || typeof cb !== 'function') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx || audioCtx.state === 'closed') {
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(1, audioCtx.currentTime);
        masterGain.connect(audioCtx.destination);
      } else if (masterGain) {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.setValueAtTime(1, audioCtx.currentTime);
      }
      if (audioCtx.state === 'running') {
        cb(audioCtx, masterGain || audioCtx.destination);
      } else if (typeof audioCtx.resume === 'function') {
        audioCtx.resume().then(() => {
          if (audioCtx && audioCtx.state === 'running') {
            cb(audioCtx, masterGain || audioCtx.destination);
          }
        }).catch(() => {});
      }
    } catch (e) {}
  }

  function silenceAudioNow() {
    if (!audioCtx || !masterGain || audioCtx.state !== 'running') return;
    try {
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value || 1), now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    } catch (e) {}
  }

  function playTone(ctx, dest, freq, startOffset, duration, gainPeak, waveType) {
    if (!ctx || !dest) return;
    try {
      const now = ctx.currentTime + (startOffset || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = waveType || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak || 0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(dest);
      osc.onended = () => {
        try { osc.disconnect(); gain.disconnect(); } catch (e) {}
      };
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch (e) {}
  }

  function playStartRiff(enabled) {
    withRunningAudio(enabled, (ctx, dest) => {
      [523.25, 659.25, 783.99].forEach((hz, i) => playTone(ctx, dest, hz, i * 0.065, 0.22, 0.09, 'triangle'));
    });
  }

  function playStreakNote(enabled, streakIdx, beatIdxZeroBased) {
    withRunningAudio(enabled, (ctx, dest) => {
      const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, (streakIdx || 1) - 1));
      const hz = PENTATONIC_HZ[idx];
      playTone(ctx, dest, hz, 0, 0.24, 0.12, 'triangle');
      playTone(ctx, dest, hz * 1.5, 0.04, 0.18, 0.045, 'sine');
      // Subtle phrase resolution accent on Beat 4 and Beat 8
      if (beatIdxZeroBased === 3) {
        playTone(ctx, dest, 783.99, 0.09, 0.24, 0.075, 'triangle');
      } else if (beatIdxZeroBased === 7) {
        playTone(ctx, dest, 1046.50, 0.09, 0.30, 0.09, 'triangle');
      }
    });
  }

  function playRoundMelodySummary(enabled, outcomes, perfect) {
    withRunningAudio(enabled, (ctx, dest) => {
      let run = 0;
      const list = Array.isArray(outcomes) ? outcomes : [];
      list.forEach((o, i) => {
        if (o === 'hit') {
          run++;
          const hz = PENTATONIC_HZ[Math.min(run, PENTATONIC_HZ.length) - 1];
          playTone(ctx, dest, hz, i * 0.11, 0.19, 0.08, 'triangle');
        } else {
          run = 0;
          playTone(ctx, dest, 196.00, i * 0.11, 0.16, 0.055, 'sine');
        }
      });
      const chordOffset = list.length * 0.11 + 0.06;
      const chord = perfect ? [523.25, 659.25, 783.99, 1046.50] : [523.25, 659.25, 783.99];
      chord.forEach((hz, cIdx) => playTone(ctx, dest, hz, chordOffset + cIdx * 0.055, 0.32, 0.085, 'triangle'));
    });
  }

  // Gentle in-key A3 -> G3 low chime on a slip (never harsh)
  function playGentleSlip(enabled) {
    withRunningAudio(enabled, (ctx, dest) => {
      playTone(ctx, dest, 220.00, 0, 0.16, 0.07, 'sine');
      playTone(ctx, dest, 196.00, 0.09, 0.20, 0.06, 'sine');
    });
  }

  // Isolated runtime + preview stores (keyed by sessionScope + ':' + stuId)
  const runtimeByKey = Object.create(null);
  const previewStoreByStu = Object.create(null);
  const fallbackMemStoreByStu = Object.create(null);
  let activeDisposer = null;

  function sanitizeIdMap(rawObj) {
    const clean = {};
    if (!rawObj || typeof rawObj !== 'object') return clean;
    Object.keys(rawObj).forEach(k => {
      if (rawObj[k] && BANK_ID_SET.has(k)) clean[k] = 1;
    });
    return clean;
  }

  function normalizeArenaRecord(a) {
    const src = (a && typeof a === 'object') ? a : {};
    const mastered = sanitizeIdMap(src.mastered);
    const missed = sanitizeIdMap(src.missed);
    // Keep mastered and missed strictly disjoint (missed wins until re-mastered)
    Object.keys(missed).forEach(id => { delete mastered[id]; });
    return {
      soundOn: src.soundOn !== false,
      bestScore: Math.max(0, Number(src.bestScore) || 0),
      bestStreak: Math.max(0, Number(src.bestStreak) || 0),
      roundsPlayed: Math.max(0, Number(src.roundsPlayed) || 0),
      dailyCount: Math.max(0, Number(src.dailyCount) || 0),
      lastDayIso: String(src.lastDayIso || ''),
      mastered: mastered,
      missed: missed
    };
  }

  function computeDayGap(prevIso, curIso) {
    if (!prevIso || !curIso) return 999;
    const prevD = Date.parse(prevIso + 'T00:00:00Z');
    const curD = Date.parse(curIso + 'T00:00:00Z');
    if (!Number.isFinite(prevD) || !Number.isFinite(curD)) return 999;
    return Math.round((curD - prevD) / 86400000);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildAdaptiveDeck(filterSub, saved, mode, roundMissedSnapshot) {
    if (mode === 'round-missed' && Array.isArray(roundMissedSnapshot) && roundMissedSnapshot.length) {
      return roundMissedSnapshot.slice();
    }
    const pool = BANK.filter(q => filterSub === 'all' || q.s === filterSub);
    if (!pool.length) return [];

    if (mode === 'saved-tricky') {
      const tricky = pool.filter(q => saved.missed[q.id]);
      if (tricky.length) return shuffle(tricky).slice(0, ROUND_SIZE);
    }

    // Normal 8-beat round: cap tricky backlog at 3 so the round feels fresh & encouraging,
    // ensure All Mix covers Maths + Physics + Chemistry, and start Beat 1 on a non-tricky item when possible!
    const missedPick = shuffle(pool.filter(q => saved.missed[q.id])).slice(0, 3);
    const pickedIds = new Set(missedPick.map(q => q.id));

    const unseenPool = shuffle(pool.filter(q => !pickedIds.has(q.id) && !saved.mastered[q.id]));
    const masteredPool = shuffle(pool.filter(q => !pickedIds.has(q.id) && saved.mastered[q.id]));
    const freshCandidates = unseenPool.concat(masteredPool);

    const deck = missedPick.slice();
    if (filterSub === 'all') {
      ['maths', 'physics', 'chemistry'].forEach(sub => {
        if (deck.length < ROUND_SIZE && !deck.some(q => q.s === sub)) {
          const hit = freshCandidates.find(q => q.s === sub && !pickedIds.has(q.id));
          if (hit) {
            deck.push(hit);
            pickedIds.add(hit.id);
          }
        }
      });
    }

    for (let i = 0; i < freshCandidates.length && deck.length < ROUND_SIZE; i++) {
      const cand = freshCandidates[i];
      if (!pickedIds.has(cand.id)) {
        deck.push(cand);
        pickedIds.add(cand.id);
      }
    }

    const mixed = shuffle(deck);
    // Open Beat 1 with a non-missed question whenever possible so confidence starts high
    const nonMissedIdx = mixed.findIndex(q => !saved.missed[q.id]);
    if (nonMissedIdx > 0) {
      const first = mixed[nonMissedIdx];
      mixed[nonMissedIdx] = mixed[0];
      mixed[0] = first;
    }
    return mixed;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function makeSoundIconSvg(isOn) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'arena-sound-ico');
    const poly = document.createElementNS(ns, 'path');
    poly.setAttribute('d', 'M3.5 7.5H6.8L11.2 3.8V16.2L6.8 12.5H3.5V7.5Z');
    poly.setAttribute('stroke', 'currentColor');
    poly.setAttribute('stroke-width', '1.7');
    poly.setAttribute('stroke-linejoin', 'round');
    svg.append(poly);
    const wave = document.createElementNS(ns, 'path');
    if (isOn) {
      wave.setAttribute('d', 'M14 7.2C15.1 8.6 15.1 11.4 14 12.8M16.3 5.2C18.2 7.8 18.2 12.2 16.3 14.8');
    } else {
      wave.setAttribute('d', 'M14.2 7.8L17.8 12.2M17.8 7.8L14.2 12.2');
    }
    wave.setAttribute('stroke', 'currentColor');
    wave.setAttribute('stroke-width', '1.7');
    wave.setAttribute('stroke-linecap', 'round');
    svg.append(wave);
    return svg;
  }

  function unmountAll() {
    if (typeof activeDisposer === 'function') {
      try { activeDisposer(); } catch (e) {}
      activeDisposer = null;
    }
    silenceAudioNow();
  }

  function resetPreview() {
    unmountAll();
    Object.keys(previewStoreByStu).forEach(k => { delete previewStoreByStu[k]; });
    Object.keys(runtimeByKey).forEach(k => {
      if (k.indexOf('preview:') === 0) delete runtimeByKey[k];
    });
  }

  function mount(container, opts) {
    if (!container || !opts || !opts.studentId) return null;
    unmountAll();

    const stuId = String(opts.studentId);
    const isPrivate = opts.isPrivateStudent !== false;
    const loadFn = opts.loadProgress;
    const updateFn = opts.updateProgress;
    const getTodayFn = typeof opts.getTodayIso === 'function'
      ? opts.getTodayIso
      : () => (opts.todayIso || new Date().toISOString().slice(0, 10));

    function getSaved() {
      if (!isPrivate) {
        if (!previewStoreByStu[stuId]) previewStoreByStu[stuId] = normalizeArenaRecord({});
        return normalizeArenaRecord(previewStoreByStu[stuId]);
      }
      try {
        const prog = (typeof loadFn === 'function' ? loadFn(stuId) : null) || {};
        if (prog && prog.arena && typeof prog.arena === 'object') {
          return normalizeArenaRecord(prog.arena);
        }
      } catch (e) {}
      return normalizeArenaRecord(fallbackMemStoreByStu[stuId] || {});
    }

    function saveArena(mutator) {
      const next = getSaved();
      mutator(next);
      const clean = normalizeArenaRecord(next);
      if (!isPrivate) {
        previewStoreByStu[stuId] = clean;
        return clean;
      }
      fallbackMemStoreByStu[stuId] = clean;
      if (typeof updateFn === 'function') {
        try {
          updateFn(stuId, cur => { cur.arena = clean; });
        } catch (e) {}
      }
      return clean;
    }

    const rtKey = (isPrivate ? 'private:' : 'preview:') + stuId;
    if (!runtimeByKey[rtKey]) {
      runtimeByKey[rtKey] = {
        phase: 'idle', // 'idle' | 'playing' | 'summary'
        filter: 'all',
        deck: [],
        orders: [],
        idx: 0,
        score: 0,
        rhythmPts: 0,
        streak: 0,
        maxRoundStreak: 0,
        outcomes: [],
        roundMissed: [],
        answeredOrig: -1,
        advanceAt: 0,
        roundCommitted: false,
        beatStartMs: 0,
        autoTimer: 0,
        tickTimer: 0
      };
    }
    const st = runtimeByKey[rtKey];

    function clearTimers() {
      if (st.autoTimer) { clearTimeout(st.autoTimer); st.autoTimer = 0; }
      if (st.tickTimer) { clearInterval(st.tickTimer); st.tickTimer = 0; }
    }

    const host = el('div', 'att-card att-arena-card no-print');
    host.tabIndex = -1;
    const liveSr = el('div', 'arena-sr-only');
    liveSr.setAttribute('aria-live', 'polite');
    container.append(host);

    function isHostActive() {
      return Boolean(host.isConnected && host.offsetParent !== null);
    }

    activeDisposer = () => {
      clearTimers();
    };

    function commitRoundStatsOnce() {
      if (st.roundCommitted) return;
      st.roundCommitted = true;
      const todayIso = getTodayFn();
      saveArena(a => {
        a.roundsPlayed = (a.roundsPlayed || 0) + 1;
        if (st.rhythmPts > (a.bestScore || 0)) a.bestScore = st.rhythmPts;
        if (st.maxRoundStreak > (a.bestStreak || 0)) a.bestStreak = st.maxRoundStreak;
        if (a.lastDayIso !== todayIso) {
          const gap = a.lastDayIso ? computeDayGap(a.lastDayIso, todayIso) : 0;
          a.dailyCount = (a.lastDayIso && gap === 1) ? ((a.dailyCount || 0) + 1) : 1;
          a.lastDayIso = todayIso;
        } else if (!a.dailyCount) {
          a.dailyCount = 1;
        }
      });
    }

    function startNewRound(mode) {
      clearTimers();
      const saved = getSaved();
      const snapshot = mode === 'round-missed' ? st.roundMissed.slice() : null;
      const deck = buildAdaptiveDeck(st.filter, saved, mode || 'normal', snapshot);
      if (!deck.length) return;
      st.phase = 'playing';
      st.deck = deck;
      st.orders = deck.map(() => shuffle([0, 1, 2, 3]));
      st.idx = 0;
      st.score = 0;
      st.rhythmPts = 0;
      st.streak = 0;
      st.maxRoundStreak = 0;
      st.outcomes = [];
      st.roundMissed = [];
      st.answeredOrig = -1;
      st.advanceAt = 0;
      st.roundCommitted = false;
      st.beatStartMs = Date.now();
      playStartRiff(saved.soundOn);
      render(true);
    }

    function advanceBeat() {
      clearTimers();
      st.advanceAt = 0;
      const saved = getSaved();
      if (st.idx + 1 >= st.deck.length) {
        commitRoundStatsOnce();
        st.phase = 'summary';
        const isPerfect = st.score === st.deck.length;
        playRoundMelodySummary(saved.soundOn, st.outcomes, isPerfect);
        render(true);
        return;
      }
      st.idx++;
      st.answeredOrig = -1;
      st.beatStartMs = Date.now();
      render(true);
    }

    function chooseOption(origIdx) {
      if (st.phase !== 'playing' || st.answeredOrig !== -1) return;
      if (Date.now() - st.beatStartMs < BEAT_TAP_GUARD_MS) return;
      clearTimers();
      st.answeredOrig = origIdx;
      const qObj = st.deck[st.idx];
      const isRight = origIdx === qObj.ans;
      const elapsedSec = (Date.now() - st.beatStartMs) / 1000;
      const fastBonus = isRight && elapsedSec <= RHYTHM_BONUS_SEC;
      const priorSaved = getSaved();
      const wasAlreadyMastered = Boolean(priorSaved.mastered[qObj.id]);

      if (isRight) {
        st.score++;
        st.streak++;
        if (st.streak > st.maxRoundStreak) st.maxRoundStreak = st.streak;
        st.rhythmPts += 10 + (fastBonus ? 5 : 0) + Math.min(10, (st.streak - 1) * 2);
        st.outcomes.push('hit');
        saveArena(a => {
          a.mastered[qObj.id] = 1;
          delete a.missed[qObj.id];
        });
        if (st.idx + 1 >= st.deck.length) commitRoundStatsOnce();
        playStreakNote(priorSaved.soundOn, st.streak, st.idx);
        // Hold slightly longer on first-time concepts so students can comfortably read the 1-line explanation
        const holdMs = wasAlreadyMastered ? 1650 : 2700;
        st.advanceAt = Date.now() + holdMs;
        liveSr.textContent = 'Correct! ' + qObj.why;
        render(true);
      } else {
        st.streak = 0;
        st.advanceAt = 0;
        st.outcomes.push('slip');
        st.roundMissed.push(qObj);
        saveArena(a => {
          a.missed[qObj.id] = 1;
          delete a.mastered[qObj.id];
        });
        if (st.idx + 1 >= st.deck.length) commitRoundStatsOnce();
        playGentleSlip(priorSaved.soundOn);
        liveSr.textContent = 'Quick Fix: ' + qObj.why;
        render(true);
      }
    }

    // Card-scoped keyboard support (1–4 or A–D to answer; never triggers inside inputs)
    host.addEventListener('keydown', e => {
      if (st.phase !== 'playing' || st.answeredOrig !== -1) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !e.key || e.key.length !== 1) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const k = e.key.toLowerCase();
      const slot = Math.max('1234'.indexOf(k), 'abcd'.indexOf(k));
      if (slot > -1) {
        const order = st.orders[st.idx] || [0, 1, 2, 3];
        if (order[slot] !== undefined) {
          e.preventDefault();
          chooseOption(order[slot]);
        }
      }
    });

    function render(manageFocus) {
      clearTimers();
      host.replaceChildren();
      host.append(liveSr);

      const saved = getSaved();
      const todayIso = getTodayFn();
      const masteredCount = BANK.filter(q => saved.mastered[q.id]).length;
      const trickyCount = BANK.filter(q => saved.missed[q.id] && (st.filter === 'all' || q.s === st.filter)).length;
      const streakActive = saved.dailyCount > 0 && saved.lastDayIso && computeDayGap(saved.lastDayIso, todayIso) <= 1;

      // Top Header Row (shared across idle / playing / summary)
      const top = el('div', 'arena-top');
      const brandLeft = el('div', 'arena-title-wrap');
      const eqIcon = el('span', 'arena-eq-bars' + (st.phase === 'playing' ? ' is-live' : ''));
      eqIcon.setAttribute('aria-hidden', 'true');
      eqIcon.append(el('i'), el('i'), el('i'), el('i'));

      const textCol = el('div', '');
      textCol.append(
        el('h2', 'att-sec-title arena-heading', 'Basics Rhythm Challenge \u00b7 Maths & Science Play'),
        el('p', 'att-help-line arena-sub', st.phase === 'idle'
          ? 'Tap Play for an 8-beat musical sprint on Signs, Algebra, SI Units, Energy, Valency & Formulae.'
          : 'Build your melody streak beat by beat \u2014 every slip pauses to show the 1-line fix.')
      );
      brandLeft.append(eqIcon, textCol);

      const topControls = el('div', 'arena-top-controls');
      const soundBtn = el('button', 'arena-sound-btn' + (saved.soundOn ? ' is-on' : ''));
      soundBtn.type = 'button';
      soundBtn.setAttribute('aria-pressed', String(saved.soundOn));
      soundBtn.append(makeSoundIconSvg(saved.soundOn), el('span', '', saved.soundOn ? 'Sound: On' : 'Sound: Off'));
      soundBtn.addEventListener('click', () => {
        const nextOn = !saved.soundOn;
        saveArena(a => { a.soundOn = nextOn; });
        if (nextOn) playStreakNote(true, 3, 0);
        else silenceAudioNow();
        render(false);
      });
      topControls.append(soundBtn);

      if (st.phase !== 'idle') {
        const closeBtn = el('button', 'arena-close-btn', 'Exit');
        closeBtn.type = 'button';
        closeBtn.addEventListener('click', () => {
          clearTimers();
          st.advanceAt = 0;
          silenceAudioNow();
          st.phase = 'idle';
          render(false);
        });
        topControls.append(closeBtn);
      }
      top.append(brandLeft, topControls);
      host.append(top);

      // =====================================================================
      // PHASE 1: CALM COLLAPSED IDLE LAUNCHER
      // =====================================================================
      if (st.phase === 'idle') {
        const bar = el('div', 'arena-launcher');
        const pills = el('div', 'att-pill-row');
        SUBJ_FILTERS.forEach(f => {
          const active = st.filter === f.id;
          const b = el('button', 'att-filter-chip' + (active ? ' is-active' : ''), f.label);
          b.type = 'button';
          b.setAttribute('aria-pressed', String(active));
          b.addEventListener('click', () => {
            st.filter = f.id;
            render(false);
          });
          pills.append(b);
        });

        const launchRight = el('div', 'arena-launch-actions');
        if (trickyCount > 0) {
          const fixLabel = trickyCount > ROUND_SIZE
            ? ('\u25b6 Fix Tricky (' + ROUND_SIZE + ' of ' + trickyCount + ')')
            : ('\u25b6 Fix Tricky (' + trickyCount + ')');
          const fixBtn = el('button', 'arena-fix-btn', fixLabel);
          fixBtn.type = 'button';
          fixBtn.addEventListener('click', () => startNewRound('saved-tricky'));
          launchRight.append(fixBtn);
        }

        const playBtn = el('button', 'arena-play-btn', '\u25b6 Play 8-Beat Round');
        playBtn.type = 'button';
        playBtn.addEventListener('click', () => startNewRound('normal'));
        launchRight.append(playBtn);

        bar.append(pills, launchRight);
        host.append(bar);

        const statsStrip = el('div', 'arena-stats-strip');
        statsStrip.append(
          el('span', 'arena-stat-pill', 'Basics Mastered: ' + masteredCount + ' / ' + BANK.length),
          el('span', 'arena-stat-pill', 'Best Streak: ' + (saved.bestStreak > 0 ? ('x' + saved.bestStreak) : '0')),
          el('span', 'arena-stat-pill', streakActive
            ? ('Practice Streak: ' + saved.dailyCount + (saved.dailyCount === 1 ? ' day' : ' days'))
            : 'Ready for your next round')
        );
        if (!isPrivate) {
          statsStrip.append(el('span', 'arena-stat-pill is-preview-tag', 'Staff Preview (session only)'));
        }
        host.append(statsStrip);
        return;
      }

      // =====================================================================
      // PHASE 2: ACTIVE 8-BEAT RHYTHM GAMEPLAY
      // =====================================================================
      if (st.phase === 'playing') {
        const qObj = st.deck[st.idx];
        const order = st.orders[st.idx] || [0, 1, 2, 3];
        const answered = st.answeredOrig !== -1;
        const isRight = answered && st.answeredOrig === qObj.ans;

        // Two 4-Beat Musical Phrases Equalizer Bar (4 + 4) + Live Streak
        const statusRow = el('div', 'arena-status-row');
        const beatTrack = el('div', 'arena-beats');
        beatTrack.setAttribute('role', 'img');
        beatTrack.setAttribute('aria-label', 'Beat ' + (st.idx + 1) + ' of ' + st.deck.length);
        st.deck.forEach((_, bIdx) => {
          if (bIdx === 4 && st.deck.length > 4) {
            beatTrack.append(el('span', 'arena-phrase-sep'));
          }
          let cls = 'arena-beat-dot';
          if (bIdx < st.outcomes.length) cls += st.outcomes[bIdx] === 'hit' ? ' is-hit' : ' is-slip';
          else if (bIdx === st.idx) cls += ' is-current';
          beatTrack.append(el('span', cls));
        });

        const liveMeta = el('div', 'arena-live-meta');
        liveMeta.append(
          el('span', 'arena-beat-count', 'Beat ' + (st.idx + 1) + ' / ' + st.deck.length),
          el('span', 'arena-streak-pill' + (st.streak >= 2 ? ' is-hot' : ''), st.streak >= 2 ? ('Melody Streak x' + st.streak) : ('Pts: ' + st.rhythmPts))
        );
        statusRow.append(beatTrack, liveMeta);
        host.append(statusRow);

        // Gentle 12s Rhythm Bonus Meter + Pressure-Free Caption
        const tempoWrap = el('div', 'arena-tempo-track');
        const tempoFill = el('div', 'arena-tempo-fill');
        tempoWrap.append(tempoFill);
        host.append(
          tempoWrap,
          el('div', 'arena-tempo-caption', '+5 rhythm bonus within 12s \u00b7 Take your time')
        );

        if (!answered) {
          const updateTempo = () => {
            if (!isHostActive()) return;
            const elapsed = (Date.now() - st.beatStartMs) / 1000;
            const pct = Math.max(0, Math.min(100, (1 - elapsed / RHYTHM_BONUS_SEC) * 100));
            tempoFill.style.width = pct.toFixed(1) + '%';
            if (pct <= 0 && st.tickTimer) {
              clearInterval(st.tickTimer);
              st.tickTimer = 0;
            }
          };
          updateTempo();
          st.tickTimer = setInterval(updateTempo, 120);
        } else {
          tempoFill.style.width = isRight ? '100%' : '0%';
        }

        // Question Stage
        const stage = el('div', 'arena-stage');
        const tagsRow = el('div', 'arena-q-tags');
        tagsRow.append(
          el('span', 'arena-subj-tag is-' + qObj.s, SUBJ_LABELS[qObj.s] || qObj.s),
          el('span', 'arena-topic-tag', qObj.tag)
        );
        const qHeading = el('h3', 'arena-question', qObj.q);
        qHeading.tabIndex = -1;
        stage.append(tagsRow, qHeading);

        const grid = el('div', 'arena-opts-grid');
        const LETTERS = ['A', 'B', 'C', 'D'];
        let firstOptBtn = null;
        order.forEach((origIdx, slotIdx) => {
          const optText = qObj.opts[origIdx];
          let cls = 'arena-opt-btn';
          let keyLabel = LETTERS[slotIdx];
          if (answered) {
            if (origIdx === qObj.ans) {
              cls += ' is-correct';
              keyLabel = '\u2713';
            } else if (origIdx === st.answeredOrig) {
              cls += ' is-wrong';
              keyLabel = '\u2717';
            } else {
              cls += ' is-dim';
            }
          }
          const btn = el('button', cls);
          btn.type = 'button';
          btn.disabled = answered;
          btn.setAttribute('data-orig-idx', String(origIdx));
          btn.append(
            el('span', 'arena-opt-key', keyLabel),
            el('span', 'arena-opt-text', optText)
          );
          btn.addEventListener('click', () => chooseOption(origIdx));
          if (!firstOptBtn) firstOptBtn = btn;
          grid.append(btn);
        });
        stage.append(grid);

        let nextBtnRef = null;
        if (answered) {
          const fb = el('div', 'arena-feedback ' + (isRight ? 'is-ok' : 'is-fix'));
          const fbId = 'arenaFb_' + stuId + '_' + st.idx;
          fb.id = fbId;
          const fbCopy = el('div', 'arena-feedback-copy');
          fbCopy.append(
            el('strong', '', isRight ? '\u2713 Spot on! ' : 'Quick Fix: '),
            document.createTextNode(qObj.why)
          );
          if (!isRight && BOOKLET_BY_SUBJ[qObj.s]) {
            const bk = BOOKLET_BY_SUBJ[qObj.s];
            const linkWrap = el('div', 'arena-booklet-wrap');
            const a = document.createElement('a');
            a.className = 'arena-booklet-link';
            a.href = bk.url;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = bk.label;
            linkWrap.append(a);
            fbCopy.append(linkWrap);
          }

          const nextBtn = el('button', 'arena-next-btn', (st.idx + 1 >= st.deck.length)
            ? 'See Round Score \u2192'
            : (isRight ? 'Next Beat \u2192' : 'Got It \u2014 Next Beat \u2192'));
          nextBtn.type = 'button';
          nextBtn.setAttribute('aria-describedby', fbId);
          nextBtn.addEventListener('click', advanceBeat);
          nextBtnRef = nextBtn;
          fb.append(fbCopy, nextBtn);
          stage.append(fb);

          // Re-arm auto-advance deadline cleanly even if Sound toggle or Attendance filter re-rendered the card!
          if (isRight && st.advanceAt > 0) {
            const expectedIdx = st.idx;
            const remaining = Math.max(120, st.advanceAt - Date.now());
            st.autoTimer = setTimeout(() => {
              if (!isHostActive()) return;
              if (st.phase === 'playing' && st.idx === expectedIdx && st.answeredOrig !== -1) {
                advanceBeat();
              }
            }, remaining);
          }
        }

        host.append(stage);

        if (manageFocus) {
          try {
            if (answered && nextBtnRef) nextBtnRef.focus({preventScroll: true});
            else if (!answered && firstOptBtn) firstOptBtn.focus({preventScroll: true});
          } catch (e) {}
        }
        return;
      }

      // =====================================================================
      // PHASE 3: ROUND SUMMARY & INSTANT MASTERY REPLAY
      // =====================================================================
      const summary = el('div', 'arena-summary');
      const perfect = st.score === st.deck.length;
      summary.append(
        el('div', 'arena-score-badge' + (perfect ? ' is-perfect' : ''), st.score + ' / ' + st.deck.length + ' Beats Nailed'),
        el('h3', 'arena-sum-title', perfect
          ? 'Full Melody! Every foundation beat was spot on.'
          : ((st.deck.length > 0 && (st.score / st.deck.length) >= 0.75)
            ? ('Strong rhythm! Review the quick fix below to hit ' + st.deck.length + '/' + st.deck.length + '.')
            : 'Great practice! Fixing tricky steps is how basics become automatic.')),
        el('p', 'arena-sum-meta', 'Rhythm Score: ' + st.rhythmPts + ' pts \u00b7 Best Melody Streak: x' + st.maxRoundStreak + ' \u00b7 Total Basics Mastered: ' + masteredCount + ' / ' + BANK.length)
      );

      if (st.roundMissed.length > 0) {
        const recap = el('div', 'arena-recap-box');
        recap.append(el('strong', 'arena-recap-head', 'Quick Review (' + st.roundMissed.length + (st.roundMissed.length === 1 ? ' concept' : ' concepts') + '):'));
        st.roundMissed.forEach(mq => {
          const item = el('div', 'arena-recap-item');
          item.append(
            el('div', 'arena-recap-q', mq.q + ' \u2192 ' + mq.opts[mq.ans]),
            el('div', 'arena-recap-why', mq.why)
          );
          if (BOOKLET_BY_SUBJ[mq.s]) {
            const bk = BOOKLET_BY_SUBJ[mq.s];
            const a = document.createElement('a');
            a.className = 'arena-booklet-link';
            a.href = bk.url;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = bk.label;
            item.append(a);
          }
          recap.append(item);
        });
        summary.append(recap);
      }

      const sumActs = el('div', 'arena-sum-actions');
      if (st.roundMissed.length > 0) {
        const retryBtn = el('button', 'arena-play-btn', '\u25b6 Replay Tricky Beats (' + st.roundMissed.length + ')');
        retryBtn.type = 'button';
        retryBtn.addEventListener('click', () => startNewRound('round-missed'));
        sumActs.append(retryBtn);
      }

      const againBtn = el('button', st.roundMissed.length > 0 ? 'arena-fix-btn' : 'arena-play-btn', '\u25b6 Play Next 8-Beat Round');
      againBtn.type = 'button';
      againBtn.addEventListener('click', () => startNewRound('normal'));
      sumActs.append(againBtn);

      summary.append(sumActs);
      host.append(summary);
    }

    render(false);
    return activeDisposer;
  }

  return {
    version: 2,
    BANK: BANK,
    mount: mount,
    unmountAll: unmountAll,
    resetPreview: resetPreview
  };
})();
