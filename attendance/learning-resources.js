/*
  My Ascend — Verified Personalized Learning Resource Catalogue (v2)
  ------------------------------------------------------------------
  Pure static, zero-dependency, hand-verified curriculum bridge for My Ascend.
  Maps each student's Board + Class + Subject + Topic keywords strictly to
  real pages, PDFs, marking schemes, and interactive quizzes on ascendgangtok.com.
  Never touches Code.gs or cloud PropertiesService storage.
*/
window.ASCEND_LEARNING_CATALOG = (() => {
  'use strict';

  function cbse10Html(slug, num, title, keywords) {
    const page = '../notes-cbse10-' + slug + '.html';
    return {
      num: num,
      title: title,
      keywords: keywords,
      notesUrl: page,
      summaryUrl: page + '#summary',
      practiceUrl: page + '#practice',
      pdfUrl: '../assets/notes-pdf/cbse10-' + slug + '.pdf',
      estMins: 12
    };
  }

  function pdfCh(path, num, title, keywords, extra) {
    return Object.assign({
      num: num,
      title: title,
      keywords: keywords,
      pdfUrl: path,
      notesUrl: path,
      estMins: 15
    }, extra || {});
  }

  function scopeCh(scopeUrl, num, title, keywords, extra) {
    return Object.assign({
      num: num,
      title: title,
      keywords: keywords,
      notesUrl: scopeUrl,
      notesLabel: '2027 Scope',
      isSyllabusRef: true,
      estMins: 15
    }, extra || {});
  }

  const CATALOG = {
    'cbse-10': {
      label: 'CBSE Class 10',
      board: 'CBSE',
      grade: '10',
      subjects: {
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: 'All 14 Chapter Notes', url: '../notes-cbse10-maths.html', primary: true},
            {label: 'Practice Question Papers', url: '../question-papers.html#cbse-10'},
            {label: '2027 Syllabus & Marking Scheme', url: '../assets/notes-pdf/cbse/class-10/mathematics-041-241-syllabus-and-marking-scheme.pdf'}
          ],
          studyTip: 'Write the formula first on every 3-mark and 5-mark question, keep construction arcs visible, and verify signs before boxing final answers.',
          chapters: [
            cbse10Html('maths-real-numbers', 'Ch 1', 'Real Numbers', ['real number', 'hcf', 'lcm', 'fundamental theorem', 'irrational', 'prime factor', 'prime factorisation']),
            cbse10Html('maths-polynomials', 'Ch 2', 'Polynomials', ['polynomial', 'zeroes', 'zeros', 'quadratic polynomial', 'sum of zeroes', 'coefficient']),
            cbse10Html('maths-pair-linear-equations', 'Ch 3', 'Pair of Linear Equations in Two Variables', ['linear equation', 'pair of linear', 'substitution', 'elimination', 'consistent', 'two variables']),
            cbse10Html('maths-quadratic-equations', 'Ch 4', 'Quadratic Equations', ['quadratic', 'discriminant', 'nature of roots', 'quadratic formula', 'factorisation']),
            cbse10Html('maths-arithmetic-progressions', 'Ch 5', 'Arithmetic Progressions', ['arithmetic progression', 'a.p.', 'nth term', 'common difference', 'sum of first n']),
            cbse10Html('maths-triangles', 'Ch 6', 'Triangles', ['triangle', 'bpt', 'thales', 'basic proportionality', 'similar triangle', 'similarity']),
            cbse10Html('maths-coordinate-geometry', 'Ch 7', 'Coordinate Geometry', ['coordinate', 'distance formula', 'section formula', 'midpoint', 'collinear']),
            cbse10Html('maths-intro-trigonometry', 'Ch 8', 'Introduction to Trigonometry', ['trigonometry', 'trig ratio', 'sin', 'cos', 'tan', 'sine', 'cosine', 'trigonometric identity', 'trigonometric identities']),
            cbse10Html('maths-applications-trigonometry', 'Ch 9', 'Some Applications of Trigonometry', ['applications of trigonometry', 'application of trigonometry', 'heights and distances', 'height and distance', 'angle of elevation', 'angle of depression', 'elevation', 'depression']),
            cbse10Html('maths-circles', 'Ch 10', 'Circles', ['circle', 'tangent', 'point of contact', 'secant', 'external point']),
            cbse10Html('maths-areas-circles', 'Ch 11', 'Areas Related to Circles', ['areas related to circle', 'areas related to circles', 'sector', 'segment', 'arc length']),
            cbse10Html('maths-surface-areas-volumes', 'Ch 12', 'Surface Areas and Volumes', ['surface area', 'volume', 'cylinder', 'cone', 'cones', 'sphere', 'hemisphere', 'combination of solids']),
            cbse10Html('maths-statistics', 'Ch 13', 'Statistics', ['statistics', 'mean', 'median', 'mode', 'step deviation', 'assumed mean', 'grouped data']),
            cbse10Html('maths-probability', 'Ch 14', 'Probability', ['probability', 'coin', 'coins', 'dice', 'die', 'playing card', 'random', 'sample space'])
          ]
        },
        science: {
          title: 'Science',
          hubLinks: [
            {label: 'All 13 Chapter Notes', url: '../notes-cbse10-science.html', primary: true},
            {label: 'Practice Question Papers', url: '../question-papers.html#cbse-10'},
            {label: '2027 Syllabus & Marking Scheme', url: '../assets/notes-pdf/cbse/class-10/science-086-syllabus-and-marking-scheme.pdf'}
          ],
          studyTip: 'Balance every chemical equation with state symbols, draw neat pencil ray/circuit/biology diagrams with labels, and include SI units in numericals.',
          chapters: [
            cbse10Html('science-chemical-reactions', 'Ch 1', 'Chemical Reactions and Equations', ['chemical reaction', 'balancing', 'redox', 'oxidation', 'reduction', 'displacement', 'decomposition', 'rancidity', 'corrosion']),
            cbse10Html('science-acids-bases-salts', 'Ch 2', 'Acids, Bases and Salts', ['acid', 'acids', 'base', 'bases', 'salt', 'salts', 'ph', 'indicator', 'bleaching powder', 'baking soda', 'washing soda', 'plaster of paris', 'chlor-alkali']),
            cbse10Html('science-metals-nonmetals', 'Ch 3', 'Metals and Non-metals', ['metal', 'metals', 'non-metal', 'nonmetal', 'reactivity series', 'ionic', 'metallurgy', 'roasting', 'calcination', 'electrolytic refining']),
            cbse10Html('science-carbon-compounds', 'Ch 4', 'Carbon and its Compounds', ['carbon', 'covalent', 'homologous', 'functional group', 'ethanol', 'ethanoic', 'esterification', 'saponification', 'soap', 'micelle', 'hydrocarbon']),
            cbse10Html('science-life-processes', 'Ch 5', 'Life Processes', ['life process', 'life processes', 'nutrition', 'photosynthesis', 'respiration', 'heart', 'circulation', 'excretion', 'nephron', 'digestion']),
            cbse10Html('science-control-coordination', 'Ch 6', 'Control and Coordination', ['control and coordination', 'neuron', 'reflex', 'brain', 'synapse', 'tropism', 'hormone', 'auxin', 'endocrine']),
            cbse10Html('science-how-organisms-reproduce', 'Ch 7', 'How do Organisms Reproduce?', ['reproduction', 'reproduce', 'reproductive', 'fission', 'budding', 'vegetative', 'pollination', 'fertilisation', 'placenta']),
            cbse10Html('science-heredity', 'Ch 8', 'Heredity', ['heredity', 'mendel', 'monohybrid', 'dihybrid', 'dominant', 'recessive', 'sex determination', 'inheritance']),
            cbse10Html('science-light-reflection-refraction', 'Ch 9', 'Light — Reflection and Refraction', ['reflection', 'refraction', 'mirror formula', 'lens formula', 'concave', 'convex', 'refractive index', 'magnification', 'power of lens', 'snell']),
            cbse10Html('science-human-eye', 'Ch 10', 'The Human Eye and the Colourful World', ['human eye', 'myopia', 'hypermetropia', 'presbyopia', 'prism', 'dispersion', 'scattering', 'tyndall', 'atmospheric refraction']),
            cbse10Html('science-electricity', 'Ch 11', 'Electricity', ['electricity', 'ohm', 'resistance', 'resistivity', 'series', 'parallel', 'joule', 'heating effect', 'electric power', 'potential difference', 'circuit']),
            cbse10Html('science-magnetic-effects', 'Ch 12', 'Magnetic Effects of Electric Current', ['magnetic effect', 'magnetic effects', 'solenoid', 'fleming', 'right-hand thumb', 'electromagnet', 'domestic circuit', 'live wire', 'fuse', 'overloading']),
            cbse10Html('science-our-environment', 'Ch 13', 'Our Environment', ['environment', 'ecosystem', 'food chain', 'trophic level', '10% law', 'biomagnification', 'ozone', 'biodegradable'])
          ]
        },
        sst: {
          title: 'Social Science (SST)',
          hubLinks: [
            {label: '2027 SST Syllabus & Marking Scheme', url: '../assets/notes-pdf/cbse/class-10/social-science-087-syllabus-and-marking-scheme.pdf', primary: true},
            {label: 'CBSE Class 10 Question Papers', url: '../question-papers.html#cbse-10'}
          ],
          studyTip: 'Structure 3-mark and 5-mark answers in numbered points with underlined keywords, and practise India map locations weekly.',
          chapters: []
        },
        english: {
          title: 'English',
          hubLinks: [],
          studyTip: 'Keep reading-comprehension answers crisp, follow exact CBSE letter/analytical-paragraph format, and quote one key phrase in literature answers.',
          chapters: []
        },
        nepali: {
          title: 'Nepali',
          hubLinks: [],
          studyTip: 'Practise grammar transformations, clean Devanagari spelling, and timed letter/essay writing every week.',
          chapters: []
        },
        hindi: {
          title: 'Hindi',
          hubLinks: [],
          studyTip: 'Revise Muhavare/Samas/Padbandh rules regularly and keep formal letter and Anuchhed formats clean and well-spaced.',
          chapters: []
        }
      }
    },

    'icse-10': {
      label: 'ICSE Class 10',
      board: 'ICSE',
      grade: '10',
      subjects: {
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: 'Complete 24-Chapter Booklet (PDF)', url: '../assets/notes-pdf/icse/class-10/mathematics/complete-icse-10-mathematics-notes.pdf', primary: true},
            {label: 'Browse All 24 Chapters', url: '../notes.html#icse-10-maths'},
            {label: 'Unit Test Paper (PDF)', url: '../assets/question-papers/icse/class-10/mathematics/inequations-quadratics-and-matrices-test.pdf'},
            {label: 'Solved Key (PDF)', url: '../assets/question-papers/icse/class-10/mathematics/inequations-quadratics-and-matrices-solutions.pdf'}
          ],
          studyTip: 'Show clear formula substitution, graph scales, and geometric reasons in brackets — CISCE awards step marks generously for clean working.',
          chapters: [
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch01-gst.pdf', 'Ch 1', 'Goods and Services Tax (GST)', ['gst', 'cgst', 'sgst', 'igst', 'input tax credit', 'tax', 'taxes']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch02-banking.pdf', 'Ch 2', 'Banking (Recurring Deposit Accounts)', ['banking', 'recurring deposit', 'r.d.', 'maturity value', 'instalment']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch03-shares-and-dividends.pdf', 'Ch 3', 'Shares and Dividends', ['share', 'shares', 'dividend', 'face value', 'market value', 'nominal value']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch04-linear-inequations.pdf', 'Ch 4', 'Linear Inequations', ['inequation', 'number line', 'replacement set', 'solution set'], {
              practiceUrl: '../assets/question-papers/icse/class-10/mathematics/inequations-quadratics-and-matrices-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch05-quadratic-equations.pdf', 'Ch 5', 'Quadratic Equations (With Word Problems)', ['quadratic', 'discriminant', 'significant figure', 'word problem'], {
              practiceUrl: '../assets/question-papers/icse/class-10/mathematics/inequations-quadratics-and-matrices-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch07-ratio-and-proportion.pdf', 'Ch 7', 'Ratio and Proportion', ['ratio', 'proportion', 'componendo', 'dividendo', 'mean proportional', 'continued proportion']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch08-remainder-and-factor-theorems.pdf', 'Ch 8', 'Remainder and Factor Theorems', ['remainder theorem', 'factor theorem', 'polynomial', 'cubic']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch09-matrices.pdf', 'Ch 9', 'Matrices', ['matrix', 'matrices', 'identity matrix', 'matrix multiplication', 'order of matrix'], {
              practiceUrl: '../assets/question-papers/icse/class-10/mathematics/inequations-quadratics-and-matrices-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch10-arithmetic-progression.pdf', 'Ch 10', 'Arithmetic Progression (A.P.)', ['arithmetic progression', 'a.p.', 'common difference', 'nth term']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch11-geometric-progression.pdf', 'Ch 11', 'Geometric Progression (G.P.)', ['geometric progression', 'g.p.', 'common ratio']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch12-reflection.pdf', 'Ch 12', 'Reflection', ['reflection', 'invariant', 'origin', 'x-axis', 'y-axis']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch13-section-and-midpoint-formula.pdf', 'Ch 13', 'Section and Mid-Point Formula', ['section formula', 'mid-point', 'midpoint', 'centroid']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch14-equation-of-a-line.pdf', 'Ch 14', 'Equation of a Line', ['equation of a line', 'slope', 'gradient', 'inclination', 'intercept', 'perpendicular', 'parallel line']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch15-similarity.pdf', 'Ch 15', 'Similarity', ['similarity', 'similar triangle', 'bpt', 'scale factor', 'map and model']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch16-loci.pdf', 'Ch 16', 'Loci', ['locus', 'loci', 'equidistant', 'perpendicular bisector', 'angle bisector']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch17-circles.pdf', 'Ch 17', 'Circles (Angle & Cyclic Properties)', ['cyclic quadrilateral', 'angle at centre', 'same segment', 'semicircle', 'circle property', 'circle properties']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch18-tangents-and-intersecting-chords.pdf', 'Ch 18', 'Tangents and Intersecting Chords', ['tangent', 'alternate segment', 'intersecting chord']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch19-constructions.pdf', 'Ch 19', 'Constructions', ['construction', 'circumcircle', 'incircle']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch20-cylinder-cone-and-sphere.pdf', 'Ch 20', 'Cylinder, Cone and Sphere', ['cylinder', 'cone', 'cones', 'sphere', 'mensuration', 'volume', 'surface area', 'recasting']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch21-trigonometrical-identities.pdf', 'Ch 21', 'Trigonometrical Identities', ['trigonometrical identity', 'trigonometrical identities', 'trigonometric identity', 'trigonometric identities', 'trigonometry', 'sec', 'cosec', 'cot']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch22-heights-and-distances.pdf', 'Ch 22', 'Heights and Distances', ['heights and distances', 'height and distance', 'elevation', 'depression', 'clinometer']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch23-graphical-representation.pdf', 'Ch 23', 'Graphical Representation (Histograms & Ogives)', ['histogram', 'ogive', 'cumulative frequency', 'quartiles', 'interquartile']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch24-measures-of-central-tendency.pdf', 'Ch 24', 'Measures of Central Tendency', ['central tendency', 'mean', 'median', 'mode', 'step-deviation', 'short-cut']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch25-probability.pdf', 'Ch 25', 'Probability', ['probability', 'die', 'dice', 'coin', 'coins', 'cards'])
          ]
        },
        physics: {
          title: 'Physics',
          hubLinks: [
            {label: 'Complete 12-Chapter Booklet (PDF)', url: '../assets/notes-pdf/icse/class-10/physics/complete-icse-10-physics-notes.pdf', primary: true},
            {label: 'Browse All 12 Chapters', url: '../notes.html#icse-10-physics'},
            {label: 'Force, Work & Energy Test + Key', url: '../question-papers.html#icse-10'}
          ],
          studyTip: 'Always draw arrow directions on light rays and circuit currents, and write full SI units on every numerical step.',
          chapters: [
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch01-force.pdf', 'Ch 1', 'Force', ['force', 'moment of force', 'torque', 'couple', 'equilibrium', 'centre of gravity', 'centripetal'], {
              practiceUrl: '../assets/question-papers/icse/class-10/physics/force-work-energy-and-power-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch02-work-energy-and-power.pdf', 'Ch 2', 'Work, Energy and Power', ['work', 'energy', 'power', 'kinetic', 'potential', 'conservation of energy'], {
              practiceUrl: '../assets/question-papers/icse/class-10/physics/force-work-energy-and-power-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch03-machines.pdf', 'Ch 3', 'Machines', ['machine', 'mechanical advantage', 'velocity ratio', 'efficiency', 'pulley', 'block and tackle', 'lever']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch04-refraction-and-total-internal-reflection.pdf', 'Ch 4', 'Refraction of Light at Plane Surfaces', ['refraction', 'refractive index', 'critical angle', 'total internal reflection', 'tir', 'prism', 'lateral displacement'], {
              practiceUrl: '../assets/question-papers/icse/class-10/physics/refraction-and-total-internal-reflection-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch05-refraction-through-a-lens.pdf', 'Ch 5', 'Refraction Through a Lens', ['lens', 'lenses', 'convex lens', 'concave lens', 'focal length', 'power of lens', 'magnifying glass']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch06-spectrum.pdf', 'Ch 6', 'Spectrum', ['spectrum', 'dispersion', 'electromagnetic', 'ultraviolet', 'infrared', 'scattering']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch07-sound.pdf', 'Ch 7', 'Sound', ['sound', 'echo', 'sonar', 'resonance', 'forced vibration', 'damped', 'pitch', 'loudness', 'timbre']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch08-current-electricity.pdf', 'Ch 8', 'Current Electricity', ['current electricity', 'ohm', 'emf', 'internal resistance', 'series', 'parallel', 'electrical energy', 'kilowatt']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch09-household-circuits.pdf', 'Ch 9', 'Household Circuits', ['household circuit', 'fuse', 'mcb', 'earthing', 'three-pin', 'dual control', 'ring system']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch10-electromagnetism.pdf', 'Ch 10', 'Electromagnetism', ['electromagnetism', 'oersted', 'solenoid', 'fleming', 'dc motor', 'electromagnetic induction', 'lenz', 'ac generator', 'transformer']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch11-calorimetry.pdf', 'Ch 11', 'Calorimetry', ['calorimetry', 'heat capacity', 'specific heat', 'latent heat', 'calorimeter', 'heating curve']),
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch12-radioactivity.pdf', 'Ch 12', 'Radioactivity', ['radioactivity', 'alpha', 'beta', 'gamma', 'isotope', 'nuclear fission', 'nuclear fusion', 'background radiation'])
          ]
        },
        chemistry: {
          title: 'Chemistry',
          hubLinks: [
            {label: 'ICSE 10 Chemistry Notes', url: '../notes.html#icse-10-chemistry', primary: true},
            {label: 'Ch. 1 & 2 Unit Test + Key (PDF)', url: '../assets/question-papers/icse/class-10/chemistry/periodic-table-and-chemical-bonding-test.pdf'},
            {label: 'Organic Chemistry Interactive Quiz', url: '../assets/quizzes/icse/class-10/chemistry/organic-chemistry.html'}
          ],
          studyTip: 'Write balanced equations with conditions (temperature, catalyst, conc./dil.) and visible observations (precipitate colour, gas test).',
          chapters: [
            pdfCh('../assets/question-papers/icse/class-10/chemistry/periodic-table-and-chemical-bonding-test.pdf', 'Ch 1', 'Periodic Table & Periodic Properties (Unit Test & Solved Key)', ['periodic table', 'periodic properties', 'ionisation potential', 'electron affinity', 'electronegativity', 'atomic size', 'alkali metals', 'halogens', 'chapter 1'], {
              notesLabel: 'Unit Test',
              keyUrl: '../assets/question-papers/icse/class-10/chemistry/periodic-table-and-chemical-bonding-solutions.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/chemistry/ch02-chemical-bonding.pdf', 'Ch 2', 'Chemical Bonding', ['chemical bonding', 'electrovalent', 'ionic', 'covalent', 'coordinate bond', 'electron dot', 'hydronium', 'ammonium'], {
              practiceUrl: '../assets/question-papers/icse/class-10/chemistry/periodic-table-and-chemical-bonding-test.pdf',
              practiceLabel: 'Unit Test',
              keyUrl: '../assets/question-papers/icse/class-10/chemistry/periodic-table-and-chemical-bonding-solutions.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-10/chemistry/ch03-acids-bases-and-salts.pdf', 'Ch 3', 'Study of Acids, Bases and Salts', ['acid', 'acids', 'base', 'bases', 'salt', 'salts', 'basicity', 'acidity', 'ph', 'neutralisation', 'titration']),
            pdfCh('../assets/notes-pdf/icse/class-10/chemistry/ch04-analytical-chemistry.pdf', 'Ch 4', 'Analytical Chemistry', ['analytical chemistry', 'naoh', 'nh4oh', 'ammonium hydroxide', 'sodium hydroxide', 'precipitate', 'amphoteric']),
            pdfCh('../assets/question-papers/icse/class-10/chemistry/organic-chemistry.pdf', 'Ch 12', 'Organic Chemistry (Practice & Quiz)', ['organic', 'alkane', 'alkene', 'alkyne', 'alcohol', 'carboxylic', 'iupac', 'isomer'], {
              notesLabel: 'Paper PDF',
              quizUrl: '../assets/quizzes/icse/class-10/chemistry/organic-chemistry.html',
              practiceUrl: '../assets/question-papers/icse/class-10/chemistry/organic-chemistry.pdf'
            })
          ]
        },
        economics: {
          title: 'Economics',
          hubLinks: [
            {label: 'Demand & Elasticity Test (PDF)', url: '../assets/question-papers/icse/class-10/economics/demand-and-elasticity-test.pdf', primary: true},
            {label: 'Demand & Elasticity Solutions (PDF)', url: '../assets/question-papers/icse/class-10/economics/demand-and-elasticity-solutions.pdf'}
          ],
          studyTip: 'Always label both axes and shifts clearly on demand and supply curves before explaining the economic reason.',
          chapters: []
        },
        biology: {
          title: 'Biology',
          hubLinks: [
            {label: 'ICSE 10 Study Notes Hub', url: '../notes.html#icse-10'}
          ],
          studyTip: 'Focus on exact biological location-and-function pairs, experiment control setups, and crisp pencil diagrams.',
          chapters: []
        },
        geography: {
          title: 'Geography',
          hubLinks: [
            {label: 'ICSE 10 Study Notes Hub', url: '../notes.html#icse-10'}
          ],
          studyTip: 'Practise 4-figure and 6-figure Survey of India toposheet grid references, neat India map markings with arrows, and 5 core Section B units (Climate, Soil, Water, Minerals/Transport, Waste).',
          chapters: []
        },
        history: {
          title: 'History & Civics',
          hubLinks: [
            {label: 'ICSE 10 Study Notes Hub', url: '../notes.html#icse-10'}
          ],
          studyTip: 'Write crisp point-wise sub-parts for Union Parliament, Executive & Judiciary in Civics, and anchor Indian National Movement & Contemporary World answers with exact years, causes, and clauses.',
          chapters: []
        },
        hindi: {
          title: 'Hindi',
          hubLinks: [],
          studyTip: 'Revise speaker-and-context extracts in Sahitya Sagar / Ekanki Sanchay, strict letter and essay format in Section A, and daily Muhavare, Vilom, and Vakya Parivartan drills.',
          chapters: []
        }
      }
    },

    'cbse-12': {
      label: 'CBSE Class 12',
      board: 'CBSE',
      grade: '12',
      subjects: {
        physics: {
          title: 'Physics',
          hubLinks: [
            {label: 'CBSE 12 Physics Sample Papers & Marking Schemes', url: '../physics/sample-papers/', primary: true},
            {label: '2027 Physics (042) Syllabus & Marking Scheme', url: '../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf'},
            {label: 'Class 12 Question Papers', url: '../question-papers.html#cbse-12'}
          ],
          studyTip: 'Practise derivations with clean ray/circuit/field diagrams first, then time yourself on 3-mark and case-study numericals using official CBSE marking schemes.',
          chapters: [
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 1', 'Electric Charges and Fields', ['electric charge', 'electric field', 'coulomb', 'gauss', 'electric flux', 'dipole', 'electrostatics'], {
              practiceUrl: '../assets/question-papers/cbse/class-12/physics/ch01-electric-charges-and-fields-test.pdf',
              practiceLabel: 'Unit Test',
              keyUrl: '../assets/question-papers/cbse/class-12/physics/ch01-electric-charges-and-fields-solutions.pdf'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 2', 'Electrostatic Potential and Capacitance', ['electrostatic potential', 'capacitance', 'capacitor', 'equipotential', 'dielectric'], {
              practiceUrl: '../assets/question-papers/cbse/class-12/physics/ch02-electrostatic-potential-and-capacitance-test.pdf',
              practiceLabel: 'Unit Test',
              keyUrl: '../assets/question-papers/cbse/class-12/physics/ch02-electrostatic-potential-and-capacitance-solutions.pdf'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 3', 'Current Electricity', ['current electricity', 'drift velocity', 'kirchhoff', 'wheatstone', 'internal resistance', 'mobility'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 4', 'Moving Charges and Magnetism', ['moving charges', 'biot-savart', 'biot savart', 'ampere', 'galvanometer', 'lorentz'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 5', 'Magnetism and Matter', ['magnetism and matter', 'diamagnetic', 'paramagnetic', 'ferromagnetic', 'bar magnet'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 6', 'Electromagnetic Induction', ['electromagnetic induction', 'emi', 'faraday', 'lenz', 'motional emf', 'inductance', 'self-inductance', 'mutual inductance'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 7', 'Alternating Current', ['alternating current', 'lcr', 'impedance', 'reactance', 'phasor', 'transformer', 'rms', 'power factor'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 8', 'Electromagnetic Waves', ['electromagnetic wave', 'displacement current', 'em spectrum'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 9', 'Ray Optics and Optical Instruments', ['ray optics', 'lens maker', 'total internal reflection', 'tir', 'optical fibre', 'microscope', 'telescope', 'prism'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 10', 'Wave Optics', ['wave optics', 'huygens', 'wavefront', 'interference', 'young', 'diffraction', 'coherent'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 11', 'Dual Nature of Radiation and Matter', ['dual nature', 'photoelectric', 'de broglie', 'photon', 'work function'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 12', 'Atoms', ['rutherford', 'bohr', 'hydrogen spectrum', 'alpha scattering', 'atoms'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 13', 'Nuclei', ['nuclei', 'mass defect', 'binding energy', 'nuclear fission', 'nuclear fusion', 'nuclear force'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            }),
            scopeCh('../assets/notes-pdf/cbse/class-12/physics-042-syllabus-and-marking-scheme.pdf', 'Ch 14', 'Semiconductor Electronics', ['semiconductor', 'p-n junction', 'pn junction', 'diode', 'rectifier', 'energy band'], {
              practiceUrl: '../physics/sample-papers/',
              practiceLabel: 'Sample Papers'
            })
          ]
        },
        chemistry: {
          title: 'Chemistry',
          hubLinks: [
            {label: 'Essential Chemistry Basics & Formulas (PDF)', url: '../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', primary: true},
            {label: 'Screening Test Paper (PDF)', url: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf'},
            {label: 'Solved Answer Key (PDF)', url: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test-solutions.pdf'}
          ],
          studyTip: 'Keep named organic reactions, reagents, Physical Chemistry formula units, and d/f-block reasoning questions on a 1-page weekly revision sheet.',
          chapters: [
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 1', 'Solutions', ['solutions', 'molarity', 'molality', 'raoult', 'colligative', 'osmotic pressure', 'van\'t hoff'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 2', 'Electrochemistry', ['electrochemistry', 'nernst', 'galvanic', 'kohlrausch', 'conductance', 'faraday', 'electrolytic'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 3', 'Chemical Kinetics', ['chemical kinetics', 'rate law', 'order of reaction', 'half-life', 'arrhenius', 'activation energy'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 4', 'The d- and f-Block Elements', ['d-block', 'f-block', 'transition elements', 'lanthanoid', 'potassium dichromate', 'permanganate'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 5', 'Coordination Compounds', ['coordination compound', 'ligand', 'werner', 'crystal field', 'valence bond', 'chelate'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 6', 'Haloalkanes and Haloarenes', ['haloalkane', 'haloarene', 'sn1', 'sn2', 'chirality', 'grignard'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 7', 'Alcohols, Phenols and Ethers', ['alcohol', 'phenol', 'ether', 'reimer-tiemann', 'kolbe', 'williamson'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 8', 'Aldehydes, Ketones and Carboxylic Acids', ['aldehyde', 'ketone', 'carboxylic acid', 'aldol', 'cannizzaro', 'tollens', 'fehling'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 9', 'Amines', ['amine', 'diazonium', 'gabriel phthalimide', 'hoffmann bromamide', 'carbylamine', 'hinsberg'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'}),
            scopeCh('../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', 'Ch 10', 'Biomolecules', ['biomolecule', 'carbohydrate', 'glucose', 'protein', 'peptide', 'nucleic acid', 'vitamin'], {notesLabel: 'Formulas', practiceUrl: '../assets/question-papers/cbse/class-12/chemistry/diagnostic-screening-test.pdf', practiceLabel: 'Practice Test'})
          ]
        },
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: '2027 Mathematics (041) Syllabus & Marking Scheme', url: '../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', primary: true},
            {label: 'Class 12 Practice Papers', url: '../question-papers.html#cbse-12'}
          ],
          studyTip: 'Write integration/differentiation rules and vector/3D direction ratios explicitly at each step to secure full CBSE method marks.',
          chapters: [
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 1', 'Relations and Functions', ['equivalence relation', 'reflexive', 'symmetric', 'transitive', 'bijective', 'one-one', 'onto']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 2', 'Inverse Trigonometric Functions', ['inverse trigonometric', 'principal value']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 3', 'Matrices', ['matrix', 'matrices', 'symmetric matrix', 'skew-symmetric', 'invertible']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 4', 'Determinants', ['determinant', 'cofactor', 'adjoint', 'matrix method']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 5', 'Continuity and Differentiability', ['continuity', 'differentiability', 'chain rule', 'logarithmic differentiation', 'parametric']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 6', 'Applications of Derivatives', ['rate of change', 'increasing', 'decreasing', 'maxima', 'minima', 'second derivative']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 7', 'Integrals', ['integral', 'integration', 'partial fraction', 'integration by parts', 'definite integral']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 8', 'Application of the Integrals', ['application of integral', 'area under curve', 'bounded area']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 9', 'Differential Equations', ['differential equation', 'order and degree', 'variable separable', 'integrating factor']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 10', 'Vector Algebra', ['vector algebra', 'dot product', 'cross product', 'projection', 'unit vector']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 11', 'Three-Dimensional Geometry', ['3d geometry', 'three-dimensional', 'direction cosine', 'direction ratio', 'skew lines', 'shortest distance']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 12', 'Linear Programming', ['linear programming', 'lpp', 'feasible region', 'corner point', 'objective function']),
            scopeCh('../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', 'Ch 13', 'Probability', ['conditional probability', 'bayes', 'total probability', 'independent events'])
          ]
        },
        biology: {
          title: 'Biology',
          hubLinks: [
            {label: 'Class 12 Practice Resources', url: '../question-papers.html#cbse-12'}
          ],
          studyTip: 'Revise NCERT diagrams, flowcharts (Genetics, Biotechnology, Reproduction), and assertion-reason keywords line by line.',
          chapters: []
        },
        history: {
          title: 'History',
          hubLinks: [],
          studyTip: 'Structure 8-mark essays with a clear introduction, 5–6 sub-headed analytical points with historical evidence, and a concise conclusion, plus weekly map practice.',
          chapters: []
        },
        geography: {
          title: 'Geography',
          hubLinks: [],
          studyTip: 'Pair every Human & India Geography answer with current NCERT data examples, neat flowcharts, and regular world/India map marking.',
          chapters: []
        },
        polsci: {
          title: 'Political Science',
          hubLinks: [],
          studyTip: 'Anchor 4-mark and 6-mark answers with exact timelines, treaties/amendments, cartoon/passage clues, and balanced point-wise headings.',
          chapters: []
        },
        economics: {
          title: 'Economics',
          hubLinks: [],
          studyTip: 'In Macroeconomics, write formula + schedule + labelled diagram together; in Indian Economic Development, back every point with NCERT policy dates and facts.',
          chapters: []
        },
        sociology: {
          title: 'Sociology',
          hubLinks: [],
          studyTip: 'Connect NCERT sociological concepts and thinkers directly to concrete Indian society examples in crisp point-wise paragraphs.',
          chapters: []
        }
      }
    },

    'neet': {
      label: 'NEET (UG) 2027',
      board: 'NEET',
      grade: 'NEET',
      subjects: {
        physics: {
          title: 'Physics',
          hubLinks: [
            {label: 'NEET Physics Mechanics Notes', url: '../notes.html#neet-physics', primary: true},
            {label: 'NEET Physics Timed Mock Tests & Keys', url: '../question-papers.html#neet-physics'}
          ],
          studyTip: 'Log every wrong or skipped MCQ into an error notebook (concept slip vs formula slip vs calculation slip) right after each timed mock.',
          chapters: [
            pdfCh('../assets/notes-pdf/neet/physics/motion-in-a-straight-line.pdf', 'Mod 1', 'Motion in a Straight Line', ['straight line', 'kinematics', 'velocity', 'acceleration', 'motion graph', '1d motion'], {
              practiceUrl: '../assets/question-papers/neet/physics/mock-test-2-units-and-straight-line-motion.pdf'
            }),
            pdfCh('../assets/notes-pdf/neet/physics/motion-in-a-plane.pdf', 'Mod 2', 'Motion in a Plane', ['motion in a plane', 'projectile', 'vector', 'relative velocity', 'circular motion', '2d motion']),
            pdfCh('../assets/notes-pdf/neet/physics/laws-of-motion.pdf', 'Mod 3', 'Laws of Motion', ['laws of motion', 'newton', 'friction', 'free body', 'fbd', 'pulley', 'tension', 'impulse', 'momentum']),
            pdfCh('../assets/notes-pdf/neet/physics/work-energy-and-power.pdf', 'Mod 4', 'Work, Energy and Power', ['work', 'energy', 'power', 'collision', 'vertical circle', 'work-energy theorem'])
          ]
        },
        chemistry: {
          title: 'Chemistry',
          hubLinks: [
            {label: 'Essential Chemistry Basics & Formulas', url: '../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', primary: true}
          ],
          studyTip: 'Revise NCERT Inorganic tables, Organic reagent maps, and Physical Chemistry short-formula sheets in 25-minute active-recall blocks.',
          chapters: []
        },
        biology: {
          title: 'Biology',
          hubLinks: [],
          studyTip: 'Treat every single NCERT Biology line, diagram label, and summary paragraph as a potential statement-based or assertion-reason MCQ.',
          chapters: []
        }
      }
    },

    'cbse-9': {
      label: 'CBSE Class 9',
      board: 'CBSE',
      grade: '9',
      subjects: {
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: 'Complete Class 9 Maths Booklet (PDF)', url: '../assets/notes-pdf/cbse/class-9/mathematics/complete-class-9-mathematics-notes.pdf', primary: true},
            {label: 'Browse All 12 Chapters', url: '../notes.html#cbse-9'},
            {label: 'Class 9 Question Papers', url: '../question-papers.html#cbse-9'}
          ],
          studyTip: 'Practise geometric proofs and algebraic identities neatly step by step every day.',
          chapters: [
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch01-use-of-coordinates.pdf', 'Ch 1', 'Orienting Yourself: The Use of Coordinates', ['coordinate', 'cartesian', 'quadrant', 'abscissa', 'ordinate']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch02-linear-polynomials.pdf', 'Ch 2', 'Introduction to Linear Polynomials', ['linear polynomial', 'polynomial', 'zero of polynomial'], {
              practiceUrl: '../assets/question-papers/cbse/class-9/mathematics/linear-polynomials-and-numbers-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch03-world-of-numbers.pdf', 'Ch 3', 'The World of Numbers', ['world of numbers', 'rational', 'irrational', 'real number', 'number line', 'surds'], {
              practiceUrl: '../assets/question-papers/cbse/class-9/mathematics/linear-polynomials-and-numbers-test.pdf'
            }),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch04-algebraic-identities.pdf', 'Ch 4', 'Exploring Algebraic Identities', ['algebraic identity', 'algebraic identities', 'factorisation', 'expansion']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch05-periodic-patterns.pdf', 'Ch 5', 'Periodic & Circular Patterns', ['periodic pattern', 'circular pattern', 'circle', 'symmetry']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch06-perimeter-and-area.pdf', 'Ch 6', 'Measuring Space: Perimeter and Area', ['perimeter', 'area', 'heron', 'mensuration']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch07-introduction-to-probability.pdf', 'Ch 7', 'Introduction to Probability', ['probability', 'empirical probability', 'coin', 'dice']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch08-sequences-and-progressions.pdf', 'Ch 8', 'Exploring Sequences and Progressions', ['sequence', 'progression', 'pattern']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch09-propositions-and-converses.pdf', 'Ch 9', 'Propositions and Their Converses', ['proposition', 'converse', 'proof', 'theorem', 'deductive']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch10-understanding-data.pdf', 'Ch 10', 'Understanding Data', ['understanding data', 'statistics', 'bar graph', 'histogram', 'frequency polygon', 'mean', 'median']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch11-world-of-algorithms.pdf', 'Ch 11', 'The World of Algorithms', ['algorithm', 'flowchart', 'stepwise']),
            pdfCh('../assets/notes-pdf/cbse/class-9/mathematics/ch12-quadrilaterals.pdf', 'Ch 12', 'Quadrilaterals', ['quadrilateral', 'parallelogram', 'rhombus', 'midpoint theorem'])
          ]
        },
        science: {
          title: 'Science',
          hubLinks: [
            {label: 'Complete Class 9 Science Booklet (PDF)', url: '../assets/notes-pdf/cbse/class-9/science/complete-class-9-science-notes.pdf', primary: true},
            {label: 'Browse All 13 Chapters', url: '../notes.html#cbse-9'},
            {label: 'Class 9 Question Papers', url: '../question-papers.html#cbse-9'}
          ],
          studyTip: 'Connect definitions, SI units, and labelled diagrams together while revising each Science chapter.',
          chapters: [
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch01-entering-secondary-science.pdf', 'Ch 1', 'Entering Secondary Science', ['measurement', 'scientific method', 'si unit']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch02-cell-building-block-of-life.pdf', 'Ch 2', 'Cell: The Building Block of Life', ['cell', 'cells', 'organelle', 'mitochondria', 'nucleus', 'osmosis', 'plasma membrane']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch03-tissues-in-action.pdf', 'Ch 3', 'Tissues in Action', ['tissue', 'meristematic', 'xylem', 'phloem', 'epithelial', 'muscular']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch04-describing-motion.pdf', 'Ch 4', 'Describing Motion Around Us', ['describing motion', 'velocity', 'acceleration', 'distance-time', 'equations of motion']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch05-mixtures-and-separation.pdf', 'Ch 5', 'Exploring Mixtures and Separation', ['mixture', 'colloid', 'suspension', 'solution', 'chromatography', 'distillation']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch06-forces-and-motion.pdf', 'Ch 6', 'How Forces Affect Motion', ['force', 'newton', 'inertia', 'momentum', 'gravitation', 'buoyancy', 'archimedes']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch07-work-energy-and-machines.pdf', 'Ch 7', 'Work, Energy and Simple Machines', ['work', 'energy', 'kinetic energy', 'potential energy', 'power', 'simple machine']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch08-journey-inside-the-atom.pdf', 'Ch 8', 'Journey Inside the Atom', ['inside the atom', 'electron', 'proton', 'neutron', 'bohr', 'isotope', 'isobar', 'valency']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch09-atomic-foundations-of-matter.pdf', 'Ch 9', 'Atomic Foundations of Matter', ['atomic foundation', 'mole', 'molecular mass', 'chemical formula', 'conservation of mass']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch10-sound-waves.pdf', 'Ch 10', 'Sound Waves: Characteristics & Applications', ['sound', 'wave', 'frequency', 'wavelength', 'echo', 'ultrasound']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch11-reproduction.pdf', 'Ch 11', 'Reproduction: How Life Continues', ['reproduction', 'pollination', 'gamete', 'asexual']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch12-diversity-and-classification.pdf', 'Ch 12', 'Patterns in Life: Diversity & Classification', ['diversity', 'classification', 'taxonomy', 'kingdom', 'binomial nomenclature']),
            pdfCh('../assets/notes-pdf/cbse/class-9/science/ch13-earth-as-a-system.pdf', 'Ch 13', 'Earth as a System', ['earth as a system', 'biogeochemical', 'water cycle', 'carbon cycle', 'nitrogen cycle', 'atmosphere'])
          ]
        }
      }
    },

    'cbse-8': {
      label: 'CBSE Class 8',
      board: 'CBSE',
      grade: '8',
      subjects: {
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: 'Class 8 Maths Question Papers', url: '../question-papers.html#cbse-6-8', primary: true},
            {label: 'Interactive Maths Quizzes', url: '../quizzes.html#cbse'}
          ],
          studyTip: 'Practise daily mental arithmetic, clean steps, and interactive chapter quizzes to build strong Class 9–10 foundations.',
          chapters: []
        }
      }
    }
  };

  function buildIcseFoundationEntry(label, grade) {
    return {
      label: label,
      board: 'ICSE',
      grade: grade,
      isFoundation: true,
      subjects: {
        mathematics: {
          title: 'Mathematics',
          hubLinks: [],
          studyTip: 'Master sign rules, fractions, exponents, and the 5 standard algebraic identities on paper — they make every higher chapter effortless.',
          chapters: [
            pdfCh('../assets/notes-pdf/icse/foundation/essential-basics-of-mathematics.pdf', 'Core Guide', 'Essential Basics of Mathematics (Signs, Fractions, Exponents, Algebra & Geometry)', ['sign', 'fraction', 'bodmas', 'exponent', 'algebra', 'linear equation', 'percentage', 'geometry', 'basics'], {
              isPrimaryBasics: true,
              notesLabel: 'Open Basics PDF',
              downloadUrl: '../assets/notes-pdf/icse/foundation/essential-basics-of-mathematics.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/mathematics/ch01-rational-numbers.pdf', 'Topic 1', 'Rational Numbers & Fractions', ['rational number', 'number line', 'reciprocal'], {
              notesLabel: 'Notes PDF',
              practiceUrl: '../assets/question-papers/icse/class-8/mathematics/numbers-squares-and-exponents-test.pdf',
              practiceLabel: 'Practice Sheet',
              keyUrl: '../assets/question-papers/icse/class-8/mathematics/numbers-squares-and-exponents-solutions.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/mathematics/ch02-exponents-and-powers.pdf', 'Topic 2', 'Exponents and Powers', ['exponent', 'power', 'laws of exponents'], {
              notesLabel: 'Notes PDF'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/mathematics/ch03-squares-and-square-roots.pdf', 'Topic 3', 'Squares, Cubes & Roots', ['square root', 'cube root', 'perfect square'], {
              notesLabel: 'Squares PDF',
              practiceUrl: '../assets/notes-pdf/icse/class-8/mathematics/ch04-cubes-and-cube-roots.pdf',
              practiceLabel: 'Cubes PDF'
            }),
            pdfCh('../assets/question-papers/icse/class-8/mathematics/identities.pdf', 'Topic 4', 'Algebraic Identities (Practice Sheet, Solved Paper & 25-Q Quiz)', ['identity', 'identities', 'factorisation', 'expansion'], {
              notesLabel: 'Practice Sheet',
              practiceUrl: '../assets/question-papers/icse/class-8/mathematics/identities-and-probability-solved.pdf',
              practiceLabel: 'Solved Paper',
              quizUrl: '../assets/quizzes/icse/class-8/mathematics/identities.html'
            })
          ]
        },
        physics: {
          title: 'Physics',
          hubLinks: [],
          studyTip: 'Convert given values into consistent units first, write the formula cleanly, and include the unit on every numerical answer (except pure ratios like Relative Density).',
          chapters: [
            pdfCh('../assets/notes-pdf/icse/foundation/essential-basics-of-physics.pdf', 'Core Guide', 'Essential Basics of Physics (SI Units, Conversions, Motion, Force, Energy & Light)', ['unit', 'conversion', 'density', 'motion', 'force', 'pressure', 'energy', 'heat', 'light', 'circuit', 'basics'], {
              isPrimaryBasics: true,
              notesLabel: 'Open Basics PDF',
              downloadUrl: '../assets/notes-pdf/icse/foundation/essential-basics-of-physics.pdf'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/physics/ch02-physical-quantities-and-measurement.pdf', 'Topic 1', 'Physical Quantities, Units & Density', ['physical quantities', 'measurement', 'density', 'relative density'], {
              notesLabel: 'Notes PDF'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/physics/ch03-force-and-pressure.pdf', 'Topic 2', 'Force, Moment of Force & Pressure', ['force', 'pressure', 'moment', 'torque', 'pascal'], {
              notesLabel: 'Notes PDF'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/physics/ch04-energy.pdf', 'Topic 3', 'Work, Energy & Power Basics', ['work', 'kinetic energy', 'potential energy', 'power'], {
              notesLabel: 'Notes PDF'
            }),
            pdfCh('../assets/notes-pdf/icse/class-8/physics/ch01-matter.pdf', 'Topic 4', 'Matter & Kinetic Theory', ['matter', 'kinetic theory', 'states of matter'], {
              notesLabel: 'Notes PDF'
            }),
            pdfCh('../assets/question-papers/icse/class-8/physics/light-and-heat-transfer-test.pdf', 'Topic 5', 'Light & Heat Transfer (Test, Key & 25-Q Quizzes)', ['light', 'reflection', 'heat transfer', 'conduction', 'convection', 'radiation'], {
              notesLabel: 'Practice Test',
              keyUrl: '../assets/question-papers/icse/class-8/physics/light-and-heat-transfer-solutions.pdf',
              quizUrl: '../assets/quizzes/icse/class-8/physics/light.html',
              practiceUrl: '../assets/quizzes/icse/class-8/physics/heat-transfer.html',
              practiceLabel: 'Heat Quiz'
            })
          ]
        },
        chemistry: {
          title: 'Chemistry',
          hubLinks: [],
          studyTip: 'Practise the first 20 elements, radical valencies, criss-cross chemical formulae, and equation balancing for 10 minutes daily.',
          chapters: [
            pdfCh('../assets/notes-pdf/icse/foundation/essential-basics-of-chemistry.pdf', 'Core Guide', 'Essential Basics of Chemistry (Atoms 1–20, Valency, Radicals, Formulae & Balancing)', ['atom', 'valency', 'radical', 'formula', 'criss-cross', 'balancing', 'acid', 'base', 'indicator', 'gas test', 'basics'], {
              isPrimaryBasics: true,
              notesLabel: 'Open Basics PDF',
              downloadUrl: '../assets/notes-pdf/icse/foundation/essential-basics-of-chemistry.pdf'
            }),
            pdfCh('../assets/question-papers/icse/class-8/chemistry/language-of-chemistry.pdf', 'Topic 1', 'Language of Chemistry: Symbols, Valency & Formulae', ['language of chemistry', 'symbol', 'valency', 'radical', 'chemical formula'], {
              notesLabel: 'Practice Sheet',
              quizUrl: '../assets/quizzes/icse/class-8/chemistry/language-of-chemistry.html'
            }),
            pdfCh('../assets/question-papers/icse/class-8/chemistry/chemical-reactions-and-equations.pdf', 'Topic 2', 'Chemical Reactions & Balancing Equations', ['chemical reaction', 'balancing', 'combination', 'decomposition', 'displacement', 'oxide'], {
              notesLabel: 'Practice Sheet',
              quizUrl: '../assets/quizzes/icse/class-8/chemistry/chemical-reactions-and-equations.html'
            })
          ]
        }
      }
    };
  }

  CATALOG['icse-7'] = buildIcseFoundationEntry('ICSE Class 7', '7');
  CATALOG['icse-8'] = buildIcseFoundationEntry('ICSE Class 8', '8');
  CATALOG['icse-9'] = buildIcseFoundationEntry('ICSE Class 9', '9');
  CATALOG['icse-foundation'] = buildIcseFoundationEntry('ICSE Classes 7–9 Foundation', '7-9');

  function normalizeSubjectKey(raw) {
    const s = String(raw || '').toLowerCase().trim();
    if (!s || s === 'daily attendance') return '';
    if (/\bmath/.test(s)) return 'mathematics';
    if (/\bphy/.test(s)) return 'physics';
    if (/\bchem/.test(s)) return 'chemistry';
    if (/\bbio/.test(s)) return 'biology';
    if (/\bsci/.test(s) && !/pol|social/.test(s)) return 'science';
    if (/\bsst\b|social\s*sci/.test(s)) return 'sst';
    if (/\bhist/.test(s)) return 'history';
    if (/\bgeog/.test(s)) return 'geography';
    if (/\bpol/.test(s)) return 'polsci';
    if (/\beco/.test(s)) return 'economics';
    if (/\bsocio/.test(s)) return 'sociology';
    if (/\beng/.test(s)) return 'english';
    if (/\bnep/.test(s)) return 'nepali';
    if (/\bhind/.test(s)) return 'hindi';
    if (/\bcomp/.test(s)) return 'computer';
    return s.replace(/[^a-z0-9]+/g, '');
  }

  function extractGradeFromSource(rawText) {
    if (!rawText) return '';
    // Strip clock times (e.g. "10 am", "7:30 pm") and calendar dates (e.g. "Jan 10", "12 Feb") so batch times never hijack class numbers
    const cleaned = String(rawText).toLowerCase()
      .replace(/\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\b/g, ' ')
      .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b/g, ' ')
      .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/g, ' ');

    if (/\b7\s*(?:to|[-–—])\s*9\b/.test(cleaned)) return '7-9';
    if (/\b(?:12(?:th)?|xii)\b/.test(cleaned)) return '12';
    if (/\b(?:11(?:th)?|xi)\b/.test(cleaned)) return '11';
    if (/\b(?:10(?:th|[a-d])?|x)\b/.test(cleaned)) return '10';
    if (/\b(?:9(?:th|[a-d])?|ix)\b/.test(cleaned)) return '9';
    if (/\b(?:8(?:th|[a-d])?|viii)\b/.test(cleaned)) return '8';
    if (/\b(?:7(?:th|[a-d])?|vii)\b/.test(cleaned)) return '7';
    if (/\b(?:6(?:th|[a-d])?|vi)\b/.test(cleaned)) return '6';
    return '';
  }

  function detectBoardClassKey(cObj, stu) {
    const sources = [
      stu && stu.gradeLabel,
      cObj && cObj.classGroup,
      cObj && cObj.name
    ].filter(Boolean);
    const hay = sources.join(' ').toLowerCase();

    if (!hay) return '';
    // Guardrails: never map another board or class onto CBSE/ICSE board syllabi
    if (/\bigcse\b|\bcambridge\b|\bib\b/.test(hay)) return '';
    if (/\bneet\b/.test(hay)) return 'neet';
    if (/\bisc\b/.test(hay)) return '';

    // Board priority: student's explicit gradeLabel overrides generic batch label if both exist
    const stuLow = String((stu && stu.gradeLabel) || '').toLowerCase();
    const isIcse = /\bicse\b|\bcisce\b/.test(stuLow)
      ? true
      : (/\bcbse\b/.test(stuLow) ? false : /\bicse\b|\bcisce\b/.test(hay));

    let grade = '';
    for (let i = 0; i < sources.length; i++) {
      grade = extractGradeFromSource(sources[i]);
      if (grade) break;
    }

    if (grade === '7-9') return isIcse ? 'icse-foundation' : 'cbse-8';
    if (grade === '11') return '';
    if (grade === '12') return isIcse ? '' : 'cbse-12';
    if (grade === '10') return isIcse ? 'icse-10' : 'cbse-10';
    if (grade === '9') return isIcse ? 'icse-9' : 'cbse-9';
    if (grade === '8') return isIcse ? 'icse-8' : 'cbse-8';
    if (grade === '7') return isIcse ? 'icse-7' : 'cbse-8';
    if (grade === '6') return isIcse ? '' : 'cbse-8';
    if (isIcse && /\bfoundation\b|\bbasics\b/.test(hay)) return 'icse-foundation';
    return '';
  }

  function extractStudentSubjects(cObj, stu, dailyOnly) {
    const out = [];
    const seen = new Set();
    function pushRaw(label) {
      const clean = String(label || '').trim();
      const key = normalizeSubjectKey(clean);
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({key: key, label: clean});
    }

    if (!dailyOnly && cObj && Array.isArray(cObj.subjects)) {
      const enrolled = Array.isArray(stu && stu.subjects) ? stu.subjects : [];
      cObj.subjects.forEach(sub => {
        if (enrolled.indexOf(sub) !== -1) pushRaw(sub);
      });
    }
    if (stu && stu.optedSubjects) {
      String(stu.optedSubjects).split(/[,/&·+]+/).forEach(pushRaw);
    }
    if (stu && Array.isArray(stu.studentTeachers)) {
      stu.studentTeachers.forEach(st => {
        if (st && st.subjects) String(st.subjects).split(/[,/&·+]+/).forEach(pushRaw);
      });
    }
    return out;
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function keywordMatchesText(lowText, rawKw) {
    const k = String(rawKw || '').toLowerCase().trim();
    if (!k) return false;
    // Dotted abbreviations like a.p., g.p., r.d.
    if (/^[a-z]\.[a-z]\.?$/.test(k)) {
      const letters = k.replace(/\./g, '');
      const abbrRe = new RegExp('(?:^|[^a-z0-9])' + letters[0] + '\\.' + letters[1] + '\\.?(?=$|[^a-z0-9])', 'i');
      return abbrRe.test(lowText);
    }
    const escaped = escapeRegExp(k);
    // Strict non-alphanumeric boundaries prevent 'ph' in 'Physics', 'tan' in 'Standard', 'mode' in 'Model', 'sec' in 'Section'
    const suffix = k.length >= 5 && /[a-z]$/.test(k) ? '(?:s|es)?' : '';
    const re = new RegExp('(?:^|[^a-z0-9])' + escaped + suffix + '(?=$|[^a-z0-9])', 'i');
    return re.test(lowText);
  }

  function matchChapterByText(boardKey, subjKey, rawText) {
    const text = String(rawText || '').toLowerCase().trim();
    if (!text || text.length < 2) return null;
    const grp = CATALOG[boardKey];
    if (!grp || !grp.subjects) return null;

    const candidateKeys = subjKey && grp.subjects[subjKey]
      ? [subjKey]
      : Object.keys(grp.subjects);

    let best = null;
    let bestScore = 0;

    candidateKeys.forEach(sk => {
      const sEntry = grp.subjects[sk];
      if (!sEntry || !Array.isArray(sEntry.chapters)) return;
      sEntry.chapters.forEach(ch => {
        let score = 0;
        if (keywordMatchesText(text, ch.title)) score += 10;
        (ch.keywords || []).forEach(kw => {
          const k = String(kw || '').toLowerCase().trim();
          if (keywordMatchesText(text, k)) {
            score += Math.max(2, Math.min(6, Math.ceil(k.length / 4)));
          }
        });
        if (score > bestScore) {
          bestScore = score;
          best = {subjectKey: sk, subjectTitle: sEntry.title, chapter: ch};
        }
      });
    });

    return bestScore >= 2 ? best : null;
  }

  function isPraiseOnlyRemark(raw) {
    const s = String(raw || '').trim();
    if (!s) return false;
    if (/\b(but|however|though|although|yet|need|needs|revise|practise|practice|focus|watch|avoid|check|missing|missed|forgot|work on|careful|improve on|incomplete|weak|slip|error|mistake)\b/i.test(s)) {
      return false;
    }
    if (/^(good|very good|great|excellent|well done|superb|outstanding|brilliant|nice|neat|very neat|clean|strong|impressive|steady|consistent|better|much better|keep it up|keep going|proud of you)(\s+[a-z]+){0,4}[!.\s]*$/i.test(s)) {
      return true;
    }
    return false;
  }

  const TEACHER_QUICK_REMARKS = [
    'Good improvement',
    'Strong conceptual clarity',
    'Revise formulas & units',
    'Show intermediate steps',
    'Practise numericals daily',
    'Label diagrams neatly',
    'Complete missed lesson notes'
  ];

  const POST_TEST_SLIP_REASONS = [
    {
      id: 'concept',
      label: 'Concept gap',
      tip: 'Re-read the matched chapter summary and write 3 core definitions or laws from memory before trying another paper.'
    },
    {
      id: 'formula',
      label: 'Formula / sign slip',
      tip: 'Write the governing formula on line 1 before substituting numbers, and re-check signs and powers before boxing the answer.'
    },
    {
      id: 'steps',
      label: 'Missing steps / units / diagram',
      tip: 'Board examiners award ½-mark step credit — include formula, neat pencil diagram with arrows/labels, and the final SI unit.'
    },
    {
      id: 'time',
      label: 'Ran out of time',
      tip: 'Practise two 20-minute timed sets on paper this week so routine 2-mark and 3-mark steps become automatic.'
    }
  ];

  const EXAM_SCHEDULE_2027 = {
    wccWeeklyTestDays: [1, 6], // Monday & Saturday
    wccMockStartIso: '2027-02-04',
    wccMockEndIso: '2027-02-08',
    wccSessionEndIso: '2027-02-10'
  };

  return {
    version: 2,
    CATALOG: CATALOG,
    TEACHER_QUICK_REMARKS: TEACHER_QUICK_REMARKS,
    POST_TEST_SLIP_REASONS: POST_TEST_SLIP_REASONS,
    EXAM_SCHEDULE_2027: EXAM_SCHEDULE_2027,
    normalizeSubjectKey: normalizeSubjectKey,
    detectBoardClassKey: detectBoardClassKey,
    extractStudentSubjects: extractStudentSubjects,
    keywordMatchesText: keywordMatchesText,
    matchChapterByText: matchChapterByText,
    isPraiseOnlyRemark: isPraiseOnlyRemark
  };
})();
