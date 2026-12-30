/*
  My Ascend — Verified Personalized Learning Resource Catalogue (v1)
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
            cbse10Html('maths-real-numbers', 'Ch 1', 'Real Numbers', ['real number', 'hcf', 'lcm', 'fundamental theorem', 'irrational', 'prime factor']),
            cbse10Html('maths-polynomials', 'Ch 2', 'Polynomials', ['polynomial', 'zeroes', 'zeros', 'quadratic polynomial', 'sum of zeroes', 'coefficient']),
            cbse10Html('maths-pair-linear-equations', 'Ch 3', 'Pair of Linear Equations in Two Variables', ['linear equation', 'pair of linear', 'substitution', 'elimination', 'consistent', 'two variables']),
            cbse10Html('maths-quadratic-equations', 'Ch 4', 'Quadratic Equations', ['quadratic', 'discriminant', 'nature of roots', 'quadratic formula', 'factorisation']),
            cbse10Html('maths-arithmetic-progressions', 'Ch 5', 'Arithmetic Progressions', ['arithmetic progression', 'a.p', 'nth term', 'common difference', 'sum of first n']),
            cbse10Html('maths-triangles', 'Ch 6', 'Triangles', ['triangle', 'bpt', 'thales', 'basic proportionality', 'similar triangle', 'similarity']),
            cbse10Html('maths-coordinate-geometry', 'Ch 7', 'Coordinate Geometry', ['coordinate', 'distance formula', 'section formula', 'midpoint', 'collinear']),
            cbse10Html('maths-intro-trigonometry', 'Ch 8', 'Introduction to Trigonometry', ['trigonometry', 'trig ratio', 'sin', 'cos', 'tan', 'trigonometric identit']),
            cbse10Html('maths-applications-trigonometry', 'Ch 9', 'Some Applications of Trigonometry', ['application of trig', 'heights and distances', 'height and distance', 'elevation', 'depression']),
            cbse10Html('maths-circles', 'Ch 10', 'Circles', ['circle', 'tangent', 'point of contact', 'secant', 'external point']),
            cbse10Html('maths-areas-circles', 'Ch 11', 'Areas Related to Circles', ['areas related to circle', 'sector', 'segment', 'arc length']),
            cbse10Html('maths-surface-areas-volumes', 'Ch 12', 'Surface Areas and Volumes', ['surface area', 'volume', 'cylinder', 'cone', 'sphere', 'hemisphere', 'combination of solid']),
            cbse10Html('maths-statistics', 'Ch 13', 'Statistics', ['statistics', 'mean', 'median', 'mode', 'step deviation', 'assumed mean', 'grouped data']),
            cbse10Html('maths-probability', 'Ch 14', 'Probability', ['probability', 'coin', 'dice', 'playing card', 'random', 'sample space'])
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
            cbse10Html('science-acids-bases-salts', 'Ch 2', 'Acids, Bases and Salts', ['acid', 'base', 'salt', 'ph', 'indicator', 'bleaching powder', 'baking soda', 'washing soda', 'plaster of paris', 'chlor-alkali']),
            cbse10Html('science-metals-nonmetals', 'Ch 3', 'Metals and Non-metals', ['metal', 'non-metal', 'nonmetal', 'reactivity series', 'ionic', 'metallurgy', 'roasting', 'calcination', 'electrolytic refining']),
            cbse10Html('science-carbon-compounds', 'Ch 4', 'Carbon and its Compounds', ['carbon', 'covalent', 'homologous', 'functional group', 'ethanol', 'ethanoic', 'esterification', 'saponification', 'soap', 'micelle', 'hydrocarbon']),
            cbse10Html('science-life-processes', 'Ch 5', 'Life Processes', ['life process', 'nutrition', 'photosynthesis', 'respiration', 'heart', 'circulation', 'excretion', 'nephron', 'digestion']),
            cbse10Html('science-control-coordination', 'Ch 6', 'Control and Coordination', ['control and coordination', 'neuron', 'reflex', 'brain', 'synapse', 'tropism', 'hormone', 'auxin', 'endocrine']),
            cbse10Html('science-how-organisms-reproduce', 'Ch 7', 'How do Organisms Reproduce?', ['reproduc', 'fission', 'budding', 'vegetative', 'pollination', 'fertilisation', 'placenta']),
            cbse10Html('science-heredity', 'Ch 8', 'Heredity', ['heredity', 'mendel', 'monohybrid', 'dihybrid', 'dominant', 'recessive', 'sex determination', 'inheritance']),
            cbse10Html('science-light-reflection-refraction', 'Ch 9', 'Light — Reflection and Refraction', ['reflection', 'refraction', 'mirror formula', 'lens formula', 'concave', 'convex', 'refractive index', 'magnification', 'power of lens', 'snell']),
            cbse10Html('science-human-eye', 'Ch 10', 'The Human Eye and the Colourful World', ['human eye', 'myopia', 'hypermetropia', 'presbyopia', 'prism', 'dispersion', 'scattering', 'tyndall', 'atmospheric refraction']),
            cbse10Html('science-electricity', 'Ch 11', 'Electricity', ['electricity', 'ohm', 'resistance', 'resistivity', 'series', 'parallel', 'joule', 'heating effect', 'electric power', 'potential difference', 'circuit']),
            cbse10Html('science-magnetic-effects', 'Ch 12', 'Magnetic Effects of Electric Current', ['magnetic effect', 'solenoid', 'fleming', 'right-hand thumb', 'electromagnet', 'domestic circuit', 'live wire', 'fuse', 'overloading']),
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
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch01-gst.pdf', 'Ch 1', 'Goods and Services Tax (GST)', ['gst', 'cgst', 'sgst', 'igst', 'input tax credit', 'tax']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch02-banking.pdf', 'Ch 2', 'Banking (Recurring Deposit Accounts)', ['banking', 'recurring deposit', 'r.d', 'maturity value', 'instalment']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch03-shares-and-dividends.pdf', 'Ch 3', 'Shares and Dividends', ['share', 'dividend', 'face value', 'market value', 'nominal value']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch04-linear-inequations.pdf', 'Ch 4', 'Linear Inequations', ['inequation', 'number line', 'replacement set', 'solution set']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch05-quadratic-equations.pdf', 'Ch 5', 'Quadratic Equations (With Word Problems)', ['quadratic', 'discriminant', 'significant figure', 'word problem']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch07-ratio-and-proportion.pdf', 'Ch 7', 'Ratio and Proportion', ['ratio', 'proportion', 'componendo', 'dividendo', 'mean proportional', 'continued proportion']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch08-remainder-and-factor-theorems.pdf', 'Ch 8', 'Remainder and Factor Theorems', ['remainder theorem', 'factor theorem', 'polynomial', 'cubic']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch09-matrices.pdf', 'Ch 9', 'Matrices', ['matrix', 'matrices', 'identity matrix', 'matrix multiplication', 'order of matrix']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch10-arithmetic-progression.pdf', 'Ch 10', 'Arithmetic Progression (A.P.)', ['arithmetic progression', 'a.p', 'common difference', 'nth term']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch11-geometric-progression.pdf', 'Ch 11', 'Geometric Progression (G.P.)', ['geometric progression', 'g.p', 'common ratio']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch12-reflection.pdf', 'Ch 12', 'Reflection', ['reflection', 'invariant', 'origin', 'x-axis', 'y-axis']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch13-section-and-midpoint-formula.pdf', 'Ch 13', 'Section and Mid-Point Formula', ['section formula', 'mid-point', 'midpoint', 'centroid']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch14-equation-of-a-line.pdf', 'Ch 14', 'Equation of a Line', ['equation of a line', 'slope', 'gradient', 'inclination', 'intercept', 'perpendicular', 'parallel line']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch15-similarity.pdf', 'Ch 15', 'Similarity', ['similarity', 'similar triangle', 'bpt', 'scale factor', 'map and model']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch16-loci.pdf', 'Ch 16', 'Loci', ['locus', 'loci', 'equidistant', 'perpendicular bisector', 'angle bisector']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch17-circles.pdf', 'Ch 17', 'Circles (Angle & Cyclic Properties)', ['cyclic quadrilateral', 'angle at centre', 'same segment', 'semicircle', 'circle propert']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch18-tangents-and-intersecting-chords.pdf', 'Ch 18', 'Tangents and Intersecting Chords', ['tangent', 'alternate segment', 'intersecting chord']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch19-constructions.pdf', 'Ch 19', 'Constructions', ['construction', 'circumcircle', 'incircle']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch20-cylinder-cone-and-sphere.pdf', 'Ch 20', 'Cylinder, Cone and Sphere', ['cylinder', 'cone', 'sphere', 'mensuration', 'volume', 'surface area', 'recasting']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch21-trigonometrical-identities.pdf', 'Ch 21', 'Trigonometrical Identities', ['trigonometrical identit', 'trigonometric identit', 'trigonometry', 'sec', 'cosec', 'cot']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch22-heights-and-distances.pdf', 'Ch 22', 'Heights and Distances', ['height', 'distance', 'elevation', 'depression', 'clinometer']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch23-graphical-representation.pdf', 'Ch 23', 'Graphical Representation (Histograms & Ogives)', ['histogram', 'ogive', 'cumulative frequency', 'quartiles', 'interquartile']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch24-measures-of-central-tendency.pdf', 'Ch 24', 'Measures of Central Tendency', ['central tendency', 'mean', 'median', 'mode', 'step-deviation', 'short-cut']),
            pdfCh('../assets/notes-pdf/icse/class-10/mathematics/ch25-probability.pdf', 'Ch 25', 'Probability', ['probability', 'die', 'dice', 'coin', 'cards'])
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
            pdfCh('../assets/notes-pdf/icse/class-10/physics/ch05-refraction-through-a-lens.pdf', 'Ch 5', 'Refraction Through a Lens', ['lens', 'convex lens', 'concave lens', 'focal length', 'power of lens', 'magnifying glass']),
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
            {label: 'Organic Chemistry Paper (PDF)', url: '../assets/question-papers/icse/class-10/chemistry/organic-chemistry.pdf'},
            {label: 'Organic Chemistry Interactive Quiz', url: '../assets/quizzes/icse/class-10/chemistry/organic-chemistry.html'}
          ],
          studyTip: 'Write balanced equations with conditions (temperature, catalyst, conc./dil.) and visible observations (precipitate colour, gas test).',
          chapters: [
            pdfCh('../assets/notes-pdf/icse/class-10/chemistry/ch02-chemical-bonding.pdf', 'Ch 2', 'Chemical Bonding', ['chemical bonding', 'electrovalent', 'ionic', 'covalent', 'coordinate bond', 'electron dot']),
            pdfCh('../assets/notes-pdf/icse/class-10/chemistry/ch03-acids-bases-and-salts.pdf', 'Ch 3', 'Study of Acids, Bases and Salts', ['acid', 'base', 'salt', 'basicity', 'acidity', 'ph', 'neutralisation', 'titration']),
            pdfCh('../assets/notes-pdf/icse/class-10/chemistry/ch04-analytical-chemistry.pdf', 'Ch 4', 'Analytical Chemistry', ['analytical chemistry', 'naoh', 'nh4oh', 'ammonium hydroxide', 'sodium hydroxide', 'precipitate', 'amphoteric']),
            pdfCh('../assets/question-papers/icse/class-10/chemistry/organic-chemistry.pdf', 'Ch 12', 'Organic Chemistry (Practice & Quiz)', ['organic', 'alkane', 'alkene', 'alkyne', 'alcohol', 'carboxylic', 'iupac', 'isomer'], {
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
          chapters: []
        },
        chemistry: {
          title: 'Chemistry',
          hubLinks: [
            {label: 'Essential Chemistry Basics & Formulas (PDF)', url: '../assets/notes-pdf/cbse/class-12/chemistry-essential-basics-and-formulas.pdf', primary: true},
            {label: 'Chemistry Screening Test & Solutions', url: '../question-papers.html#cbse-12'}
          ],
          studyTip: 'Keep named organic reactions, reagents, Physical Chemistry formula units, and d/f-block reasoning questions on a 1-page weekly revision sheet.',
          chapters: []
        },
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: '2027 Mathematics (041) Syllabus & Marking Scheme', url: '../assets/notes-pdf/cbse/class-12/mathematics-041-syllabus-and-marking-scheme.pdf', primary: true},
            {label: 'Class 12 Practice Papers', url: '../question-papers.html#cbse-12'}
          ],
          studyTip: 'Write integration/differentiation rules and vector/3D direction ratios explicitly at each step to secure full CBSE method marks.',
          chapters: []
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
          chapters: []
        },
        science: {
          title: 'Science',
          hubLinks: [
            {label: 'Complete Class 9 Science Booklet (PDF)', url: '../assets/notes-pdf/cbse/class-9/science/complete-class-9-science-notes.pdf', primary: true},
            {label: 'Browse All 13 Chapters', url: '../notes.html#cbse-9'},
            {label: 'Class 9 Question Papers', url: '../question-papers.html#cbse-9'}
          ],
          studyTip: 'Connect definitions, SI units, and labelled diagrams together while revising each Science chapter.',
          chapters: []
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
    },

    'icse-8': {
      label: 'ICSE Class 8',
      board: 'ICSE',
      grade: '8',
      subjects: {
        mathematics: {
          title: 'Mathematics',
          hubLinks: [
            {label: 'ICSE Class 8 Maths Notes', url: '../notes.html#icse-8', primary: true},
            {label: 'Question Papers & Solutions', url: '../question-papers.html#icse-8'},
            {label: 'Interactive Maths Quizzes', url: '../quizzes.html#icse'}
          ],
          studyTip: 'Master identities, exponents, and step-by-step working early for smooth ICSE Class 9 & 10 preparation.',
          chapters: []
        },
        physics: {
          title: 'Physics',
          hubLinks: [
            {label: 'ICSE Class 8 Physics Notes', url: '../notes.html#icse-8', primary: true},
            {label: 'Light & Heat Tests + Solutions', url: '../question-papers.html#icse-8'},
            {label: 'Interactive Physics Quizzes', url: '../quizzes.html#icse'}
          ],
          studyTip: 'Review ray diagrams, SI units, and short conceptual reasoning questions weekly.',
          chapters: []
        },
        chemistry: {
          title: 'Chemistry',
          hubLinks: [
            {label: 'ICSE Class 8 Chemistry Papers', url: '../question-papers.html#icse-8', primary: true},
            {label: 'Interactive Chemistry Quizzes', url: '../quizzes.html#icse'}
          ],
          studyTip: 'Practise valencies, chemical formulae, and balanced equations regularly.',
          chapters: []
        },
        biology: {
          title: 'Biology',
          hubLinks: [
            {label: 'ICSE Class 8 Biology Notes & Papers', url: '../notes.html#icse-8', primary: true},
            {label: 'Control & Coordination Quiz', url: '../assets/quizzes/icse/class-8/biology/control-and-coordination.html'}
          ],
          studyTip: 'Pair neat labelled diagrams with concise point-wise definitions.',
          chapters: []
        }
      }
    }
  };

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

  function detectBoardClassKey(cObj, stu) {
    const hay = [
      stu && stu.gradeLabel,
      cObj && cObj.classGroup,
      cObj && cObj.name
    ].filter(Boolean).join(' ').toLowerCase();

    if (/\bneet\b/.test(hay)) return 'neet';
    const isIcse = /\bicse\b|\bcisce\b|\bisc\b/.test(hay);
    if (/\b12\b|\bxii\b|\b11\b|\bxi\b/.test(hay)) return isIcse ? 'cbse-12' : 'cbse-12';
    if (/\b10\b|\bx\b/.test(hay)) return isIcse ? 'icse-10' : 'cbse-10';
    if (/\b9\b|\bix\b/.test(hay)) return 'cbse-9';
    if (/\b8\b|\bviii\b/.test(hay)) return isIcse ? 'icse-8' : 'cbse-8';
    if (/\b7\b|\bvii\b|\b6\b|\bvi\b/.test(hay)) return 'cbse-8';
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

  function matchChapterByText(boardKey, subjKey, rawText) {
    const text = String(rawText || '').toLowerCase().trim();
    if (!text || text.length < 3) return null;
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
        const titleLow = ch.title.toLowerCase();
        if (text.indexOf(titleLow) !== -1) score += 10;
        (ch.keywords || []).forEach(kw => {
          const k = kw.toLowerCase();
          if (text.indexOf(k) !== -1) {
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

  const TEACHER_QUICK_REMARKS = [
    'Good improvement',
    'Strong conceptual clarity',
    'Revise formulas & units',
    'Show intermediate steps',
    'Practise numericals daily',
    'Label diagrams neatly',
    'Complete missed lesson notes'
  ];

  return {
    version: 1,
    CATALOG: CATALOG,
    TEACHER_QUICK_REMARKS: TEACHER_QUICK_REMARKS,
    normalizeSubjectKey: normalizeSubjectKey,
    detectBoardClassKey: detectBoardClassKey,
    extractStudentSubjects: extractStudentSubjects,
    matchChapterByText: matchChapterByText
  };
})();
