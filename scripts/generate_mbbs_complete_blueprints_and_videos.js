#!/usr/bin/env node
/**
 * Campus365 Bangladesh MBBS (BMDC Curriculum 2021) Complete Phase 1-4 Blueprints,
 * Card & Item Lists, Practical/OSPE/OSCE Checklists & Global Medical Video Lecture Index
 *
 * Generates structured Markdown study guides + app-ready JSON inside:
 *   downloads/16_Medical_Exams_National_International/00_Bangladesh_MBBS_Program_Phase_1_to_4/
 *   downloads/16_Medical_Exams_National_International/00_Master_Catalog_And_Trackers/
 *   data/medical_mbbs_curriculum_and_videos.json
 *   docs/BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International');
const MBBS_DIR = path.join(BASE_DIR, '00_Bangladesh_MBBS_Program_Phase_1_to_4');
const META_DIR = path.join(BASE_DIR, '00_Master_Catalog_And_Trackers');

fs.mkdirSync(MBBS_DIR, { recursive: true });
fs.mkdirSync(META_DIR, { recursive: true });

const MBBS_PHASES = [
  {
    phase: 'Phase I (1st Professional MBBS — 1.5 Years)',
    folder: '01_Phase_1_First_Prof',
    totalMarks: 1300,
    subjects: [
      {
        code: '01_Anatomy',
        name: 'Anatomy (Gross, Histology, Embryology & Neuroanatomy)',
        marks: { total: 500, written_mcq_saq: 180, formative: 20, oral_viva: 150, practical_ospe: 150 },
        cards: [
          { card: 'Card 1: General Anatomy, General Embryology & General Histology', items: ['Anatomical terminology & planes', 'Bones, cartilage & joints classification', 'Muscular, vascular & nervous system basics', 'Gametogenesis, fertilization, implantation & bilaminar/trilaminar disc', 'Placenta, fetal membranes & teratology', 'Epithelial, connective, muscular & nervous tissue histology'] },
          { card: 'Card 2: Superior Extremity (Upper Limb)', items: ['Clavicle, scapula, humerus, radius, ulna & articulated hand', 'Pectoral region, mammary gland & axilla', 'Brachial plexus & nerve injuries (Erb, Klumpke, Wrist drop, Claw hand)', 'Arm, cubital fossa, forearm & palmar spaces', 'Shoulder, elbow & wrist joints'] },
          { card: 'Card 3: Inferior Extremity (Lower Limb)', items: ['Hip bone, femur, patella, tibia, fibula & foot arches', 'Femoral triangle, adductor canal & femoral hernia', 'Gluteal region, sciatic nerve & Trendelenburg sign', 'Popliteal fossa, compartments of leg & venous drainage (varicose veins)', 'Hip, knee & ankle joints'] },
          { card: 'Card 4: Thorax', items: ['Thoracic cage, ribs, sternum, intercostal spaces & diaphragm', 'Mediastinum divisions & contents', 'Pleura, lungs, bronchopulmonary segments & tracheobronchial tree', 'Pericardium, heart chambers, coronary circulation & conducting system', 'Oesophagus, thoracic duct, azygos system & great vessels'] },
          { card: 'Card 5: Abdomen & Pelvis', items: ['Anterior abdominal wall, rectus sheath & inguinal canal/hernia', 'Peritoneum, lesser sac, epiploic foramen & mesentery', 'Stomach, duodenum, small/large intestine, appendix & portal vein', 'Liver, biliary tree, pancreas, spleen & kidneys/ureters', 'Pelvic floor, urinary bladder, rectum, prostate, uterus, ovaries & perineum'] },
          { card: 'Card 6: Head, Neck & Eyeball', items: ['Skull bones, cranial fossae, foramina & scalp layers', 'Face muscles, facial nerve, parotid gland & temporal/infratemporal fossa', 'Triangles of neck, thyroid, parathyroid, pharynx & larynx', 'Cranial nerves I–XII pathways & lesions', 'Orbit, eyeball, ear & nasal cavity/paranasal sinuses'] },
          { card: 'Card 7: Neuroanatomy', items: ['Spinal cord tracts (ascending & descending) & lesions', 'Brainstem (medulla, pons, midbrain) & cranial nerve nuclei', 'Cerebellum, fourth ventricle & diencephalon (thalamus/hypothalamus)', 'Cerebral cortex functional areas, basal ganglia & internal capsule', 'Circle of Willis, dural venous sinuses, meninges & CSF circulation'] }
        ],
        practicals_ospe: [
          'Soft-part viscera identification & anatomical position (Heart, Lung, Liver, Stomach, Kidney, Brain, Uterus)',
          'Osteology spots & muscle attachments (all major bones & skull foramina)',
          'Histology microscopy slides (25+ standard H&E slides: epithelia, glands, vessels, organs)',
          'Surface marking & radiological anatomy (CXR, KUB, Barium meal, Skull X-ray)',
          'Embryology models & congenital anomalies'
        ],
        recommendedBooks: [
          'BD Chaurasia Human Anatomy (Vol 1–4) / Datta Essentials of Human Anatomy',
          'Snell Clinical Anatomy by Regions & Clinical Neuroanatomy',
          'Langman Medical Embryology',
          'Junqueira Basic Histology / DiFiore Atlas of Histology',
          'Netter Atlas of Human Anatomy',
          '[FREE LOCAL PDF] OpenStax Anatomy and Physiology 2e (CC-BY)',
          '[FREE LOCAL PDF] WHO Manual of Diagnostic Imaging — Radiographic Anatomy'
        ],
        videoChannels: [
          { name: 'Sam Webster (Gross Anatomy)', url: 'https://www.youtube.com/@SamWebster' },
          { name: 'Ninja Nerd (Anatomy & Neuroanatomy)', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
          { name: 'TeachMeAnatomy / Kenhub Free', url: 'https://teachmeanatomy.info/' },
          { name: 'Dr. Najeeb Lectures (Neuroanatomy & Embryology)', url: 'https://www.youtube.com/@DoctorNajeeb' },
          { name: 'Axis Medical School (BD MBBS Anatomy Cards)', url: 'https://www.youtube.com/@AxisMedicalSchool' }
        ]
      },
      {
        code: '02_Physiology',
        name: 'Physiology',
        marks: { total: 400, written_mcq_saq: 180, formative: 20, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: General Physiology & Nerve-Muscle', items: ['Homeostasis & feedback mechanisms', 'Cell membrane transport (active/passive)', 'Resting membrane potential & action potential', 'Neuromuscular junction & excitation-contraction coupling (skeletal & smooth muscle)'] },
          { card: 'Card 2: Blood & Body Fluids', items: ['Plasma proteins & erythropoiesis', 'Haemoglobin, anaemia & jaundice physiology', 'WBC, immunity & blood groups (ABO, Rh, transfusion hazards)', 'Haemostasis, coagulation cascade & fibrinolysis'] },
          { card: 'Card 3: Cardiovascular System (CVS)', items: ['Cardiac muscle properties & conducting system', 'Cardiac cycle, heart sounds & JVP waves', 'Normal ECG waves, intervals & basic arrhythmias', 'Cardiac output, Starling law, BP regulation & shock physiology'] },
          { card: 'Card 4: Respiratory System', items: ['Mechanics of breathing, compliance & surfactant', 'Lung volumes, capacities & spirometry', 'O₂ & CO₂ transport, Bohr/Haldane effects & O₂-Hb dissociation curve', 'Neural & chemical regulation of respiration, hypoxia & cyanosis'] },
          { card: 'Card 5: Renal & GI Physiology', items: ['GFR, autoregulation, tubular reabsorption/secretion & countercurrent mechanism', 'Micturition reflex & renal acid-base regulation', 'GI motility, salivary/gastric/pancreatic/bile secretions & digestion/absorption'] },
          { card: 'Card 6: Endocrine & Reproductive System', items: ['Hypothalamic-pituitary axis, GH & ADH/Oxytocin', 'Thyroid, parathyroid, calcium homeostasis & adrenal cortex/medulla', 'Endocrine pancreas (insulin/glucagon) & diabetes pathophysiology', 'Spermatogenesis, menstrual cycle, ovulation, pregnancy & lactation'] },
          { card: 'Card 7: Nervous System & Special Senses', items: ['Synaptic transmission, receptors & sensory pathways', 'Motor tracts, reflexes, muscle tone & spinal cord lesions', 'Cerebellum, basal ganglia, sleep, memory & autonomic nervous system', 'Vision (optics, phototransduction, visual pathway), hearing, taste & olfaction'] }
        ],
        practicals_ospe: [
          'Haematology lab: Total RBC/WBC count, Differential count (DLC), Hb% (Sahli), ESR (Westergren), BT/CT, Blood Grouping',
          'Clinical Physiology: BP measurement (auscultatory/palpatory), Radial pulse, Apex beat, Heart sounds, Breath sounds',
          'Neurological exam: Cranial nerves, Superficial & deep tendon reflexes (knee/ankle/plantar), Visual acuity (Snellen) & Rinne/Weber tests',
          'ECG strip interpretation & Spirometry graph reading (OSPE)'
        ],
        recommendedBooks: [
          'Guyton & Hall Textbook of Medical Physiology',
          'Ganong Review of Medical Physiology',
          'Sembulingam / AK Jain / Costanzo Physiology (Rapid Review)',
          '[FREE LOCAL PDF] OpenStax Anatomy and Physiology 2e (CC-BY)'
        ],
        videoChannels: [
          { name: 'Ninja Nerd Physiology Playlists', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
          { name: 'Armando Hasudungan (Illustrated Physiology)', url: 'https://www.youtube.com/@armandohasudungan' },
          { name: 'Dr. Najeeb Medical Physiology', url: 'https://www.youtube.com/@DoctorNajeeb' },
          { name: 'Axis Medical School (BD 1st Prof Physiology)', url: 'https://www.youtube.com/@AxisMedicalSchool' }
        ]
      },
      {
        code: '03_Biochemistry',
        name: 'Biochemistry & Nutrition',
        marks: { total: 400, written_mcq_saq: 180, formative: 20, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: Biophysics, Biomolecules & Enzymes', items: ['pH, buffers, Henderson-Hasselbalch equation & osmosis', 'Chemistry of carbohydrates, lipids, amino acids & proteins', 'Enzyme kinetics (Michaelis-Menten), inhibition & clinical diagnostic enzymes'] },
          { card: 'Card 2: Metabolism & Bioenergetics', items: ['ETC & oxidative phosphorylation', 'Carbohydrate metabolism: Glycolysis, TCA, HMP shunt, Gluconeogenesis, Glycogenolysis/synthesis & DM', 'Lipid metabolism: Beta-oxidation, ketogenesis, cholesterol & lipoproteins (LDL/HDL)', 'Protein & amino acid metabolism: Urea cycle, transamination & inborn errors'] },
          { card: 'Card 3: Body Fluids, Electrolytes & Acid-Base Balance', items: ['Water & electrolyte homeostasis (Na+, K+, Ca2+)', 'Metabolic & respiratory acidosis/alkalosis & anion gap', 'ABG interpretation'] },
          { card: 'Card 4: Clinical Biochemistry & Organ Function Tests', items: ['Liver function tests (bilirubin, ALT/AST, ALP) & jaundice differentiation', 'Renal function tests (creatinine, eGFR, urea, microalbuminuria)', 'Thyroid function tests, cardiac markers (Troponin I/T) & tumor markers'] },
          { card: 'Card 5: Nutrition, Vitamins, Minerals & Molecular Biology', items: ['Vitamins (A, D, E, K, B-complex, C) & trace minerals (Fe, I, Zn)', 'PEM (Kwashiorkor/Marasmus), BMR & balanced diet', 'DNA replication, transcription, translation, PCR, recombinant DNA & gene mutations'] }
        ],
        practicals_ospe: [
          'Qualitative urine analysis: Benedict test (reducing sugar), Heat coagulation (protein), Rothera/Hay/Fouchet tests',
          'Colorimetry & Spectrophotometry: Blood glucose (GOD-POD), Serum cholesterol, Total protein, Creatinine',
          'Clinical biochemistry case reports: OGTT curves, ABG strips, LFT/RFT/Lipid profile interpretation (OSPE)'
        ],
        recommendedBooks: [
          'Harper Illustrated Biochemistry / Lippincott Biochemistry',
          'Satyanarayana / ABC of Medical Biochemistry (Prof. Mozammel Haque — BD Standard!)',
          '[FREE LOCAL PDF] OpenStax Human Nutrition & Organic Chemistry (CC-BY)'
        ],
        videoChannels: [
          { name: 'Dirty Medicine (High-Yield Biochemistry Pathways)', url: 'https://www.youtube.com/@DirtyMedicine' },
          { name: 'Ninja Nerd Biochemistry & Metabolism', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
          { name: 'AK Lectures (Biochemistry)', url: 'https://www.youtube.com/@AKLECTURES' }
        ]
      }
    ]
  },
  {
    phase: 'Phase II (2nd Professional MBBS — 1 Year)',
    folder: '02_Phase_2_Second_Prof',
    totalMarks: 600,
    subjects: [
      {
        code: '01_Pharmacology_and_Therapeutics',
        name: 'Pharmacology & Therapeutics',
        marks: { total: 300, written_mcq_saq: 90, formative: 10, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: General Pharmacology & Autonomic Nervous System (ANS)', items: ['Pharmacokinetics (ADME, bioavailability, half-life, clearance)', 'Pharmacodynamics (receptors, dose-response, agonism/antagonism, therapeutic index)', 'Adverse drug reactions (ADR), drug interactions & pharmacovigilance', 'Cholinergics, anticholinergics, adrenergics & alpha/beta blockers'] },
          { card: 'Card 2: Cardiovascular, Renal, Haematology & Respiratory Drugs', items: ['Antihypertensives (ACEi, ARB, CCB, Beta-blockers, Diuretics)', 'Antianginals, heart failure & antiarrhythmic drugs', 'Anticoagulants (Heparin, Warfarin, DOACs), antiplatelets, fibrinolytics & haematinics', 'Bronchial asthma & COPD pharmacotherapy'] },
          { card: 'Card 3: CNS, Autacoids, Pain & Anaesthetics', items: ['Sedative-hypnotics, antiepileptics, antiparkinsonian & antipsychotics/antidepressants', 'Opioid analgesics, NSAIDs & anti-gout drugs', 'General & local anaesthetics', 'Histamine, serotonin & prostaglandins'] },
          { card: 'Card 4: Antimicrobial Chemotherapy, GIT & Endocrine Pharmacology', items: ['Beta-lactams, macrolides, aminoglycosides, fluoroquinolones, tetracyclines', 'Anti-TB (RIPE), antimalarials, antifungals, antivirals & anthelmintics', 'Peptic ulcer (PPI, H2 blockers), antiemetics & laxatives/antidiarrhoeals', 'Insulin, oral hypoglycaemics, corticosteroids, thyroid & contraceptive hormones'] }
        ],
        practicals_ospe: [
          'Prescription writing (P-drug concept for Hypertension, Asthma, PUD, UTI, Enteric fever, Anaemia, Acute Diarrhoea)',
          'Dosage form identification, IV/IM/SC injection routes & ORS/IV fluid calculations',
          'Drug-drug interaction & ADR case stations (OSPE)'
        ],
        recommendedBooks: [
          'Katzung Basic & Clinical Pharmacology / Rang & Dale',
          'KD Tripathi Essentials of Medical Pharmacology / Lippincott Pharmacology',
          '[FREE LOCAL PDF] OpenStax Pharmacology (CC-BY)',
          '[FREE LOCAL PDF] WHO Model List of Essential Medicines (23rd List)'
        ],
        videoChannels: [
          { name: 'Speed Pharmacology (Concise Visual Pharmacology)', url: 'https://www.youtube.com/@SpeedPharmacology' },
          { name: 'Ninja Nerd Pharmacology', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
          { name: 'Dirty Medicine Pharmacology', url: 'https://www.youtube.com/@DirtyMedicine' }
        ]
      },
      {
        code: '02_Forensic_Medicine_and_Toxicology',
        name: 'Forensic Medicine & Toxicology',
        marks: { total: 300, written_mcq_saq: 90, formative: 10, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: Legal Procedures, Medical Ethics & Identification', items: ['Courts in Bangladesh, inquest (police vs magistrate), subpoena & dying declaration', 'BMDC Code of Ethics, informed consent, professional negligence & confidentiality', 'Personal identification (age estimation by teeth/ossification, sex, stature, fingerprints, DNA)'] },
          { card: 'Card 2: Forensic Pathology (Thanatology, Wounds & Asphyxia)', items: ['Signs of death (algor, livor, rigor mortis, putrefaction) & time since death', 'Autopsy procedure & exhumation', 'Mechanical injuries (abrasion, bruise, laceration, incised/stab/firearm wounds) & regional injuries', 'Violent asphyxial deaths (hanging, strangulation, drowning, throttling, suffocation)', 'Thermal injuries, electrocution & starvation'] },
          { card: 'Card 3: Sexual Jurisprudence, Infanticide & Forensic Psychiatry', items: ['Medicolegal examination of sexual assault victim & accused', 'Pregnancy, delivery, criminal abortion & infanticide (hydrostatic test)', 'McNaughton rule & criminal responsibility'] },
          { card: 'Card 4: Forensic Toxicology', items: ['General management of acute poisoning (decontamination, antidotes, gastric lavage)', 'Corrosives (H₂SO₄, HNO₃, Phenol), metallic poisons (Arsenic, Lead, Mercury)', 'Agricultural poisons (OPC, Aluminium phosphide), snakebite & plant poisons (Datura, Oleander)', 'CNS poisons (Opium, Alcohol, Barbiturates, Benzodiazepines, CO/Cyanide)'] }
        ],
        practicals_ospe: [
          'Medicolegal certificates: Injury certificate, Age estimation certificate, Post-mortem report, Death certificate, Sickness/Fitness certificate',
          'Weapon & poison specimen spotting (knives, firearms, OPC, Datura, snake specimens, skull/pelvis bones for sex/age)',
          'X-ray ossification centers for age determination (wrist, elbow, pelvis)'
        ],
        recommendedBooks: [
          'Reddy The Essentials of Forensic Medicine & Toxicology',
          'Apurba Nandy Principles of Forensic Medicine / Parikh Textbook of Medical Jurisprudence'
        ],
        videoChannels: [
          { name: 'Forensic Medicine Lectures BD / Marrow Free FMT Revision', url: 'https://www.youtube.com/results?search_query=forensic+medicine+mbbs+bangladesh+lectures' }
        ]
      }
    ]
  },
  {
    phase: 'Phase III (3rd Professional MBBS — 1 Year)',
    folder: '03_Phase_3_Third_Prof',
    totalMarks: 900,
    subjects: [
      {
        code: '01_Community_Medicine_and_Public_Health',
        name: 'Community Medicine & Public Health',
        marks: { total: 300, written_mcq_saq: 90, formative: 10, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: Concept of Health, Primary Health Care & Health System in BD', items: ['Dimensions & determinants of health, levels of prevention', 'Primary Health Care (Alma-Ata) & Bangladesh Health Delivery System (Community Clinic → UHC → District Hospital)', 'National Health Policy, SDG-3 & WHO/UNICEF'] },
          { card: 'Card 2: Epidemiology, Biostatistics & Research Methodology', items: ['Incidence, prevalence, morbidity/mortality rates & screening tests (sensitivity/specificity)', 'Study designs: Cross-sectional, Case-control, Cohort & RCT', 'Sampling, mean/median/SD, normal distribution, t-test, chi-square & p-value', 'Disease surveillance & outbreak investigation'] },
          { card: 'Card 3: Communicable & Non-Communicable Diseases & EPI Bangladesh', items: ['EPI Bangladesh Immunization Schedule & Cold Chain management', 'Control of TB (DOTS), Malaria, Dengue, Kala-azar, Cholera, Rabies, HIV/AIDS, Hepatitis B', 'NCD epidemiology: Hypertension, Diabetes, Cancer, COPD, Mental health'] },
          { card: 'Card 4: Maternal-Child Health, Nutrition, Environment & Occupational Health', items: ['MCH, IMCI, ANC/PNC, Family Planning methods & Demography', 'Water purification, sanitation, waste management & climate/disaster medicine', 'Occupational hazards (pneumoconiosis, lead, radiation) & ergonomic safety'] }
        ],
        practicals_ospe: [
          'RFST (Residential Field Site Training) & Day Visit report defense (Upazila Health Complex / EPI Center / Water Treatment Plant)',
          'Biostatistics calculation & Epidemiological 2×2 table problems (Odds Ratio, Relative Risk, Sensitivity, Specificity)',
          'Vaccine vials, Cold chain vaccine carrier, Contraceptive models, Entomology specimens (Anopheles/Aedes/Culex), Water chlorination spots'
        ],
        recommendedBooks: [
          'K. Park Textbook of Preventive and Social Medicine',
          'Rashid, Khabir & Hyder Textbook of Community Medicine and Public Health (Bangladesh Standard!)',
          '[FREE LOCAL PDF] OpenStax Population & Community Health (CC-BY)'
        ],
        videoChannels: [
          { name: 'Dirty Medicine / Randy Neil Biostatistics', url: 'https://www.youtube.com/@RandyNeilMD' },
          { name: 'Osmosis Epidemiology & Public Health', url: 'https://www.youtube.com/@osmosis' }
        ]
      },
      {
        code: '02_Pathology',
        name: 'Pathology (General, Systemic & Clinical Haematology)',
        marks: { total: 300, written_mcq_saq: 90, formative: 10, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: General Pathology', items: ['Cell injury, adaptation, necrosis vs apoptosis & intracellular accumulations', 'Acute & chronic inflammation, granulomatous inflammation & wound healing', 'Haemodynamics: Oedema, hyperaemia, thrombosis, embolism, infarction & shock', 'Neoplasia: Benign vs malignant, carcinogenesis, grading/staging & paraneoplastic syndromes', 'Genetic disorders & amyloidosis'] },
          { card: 'Card 2: Haematology & Blood Banking', items: ['Anaemias: Iron deficiency, Megaloblastic, Thalassemia, Sickle cell, Aplastic, Haemolytic', 'Leukaemias (ALL, AML, CLL, CML), Lymphomas (Hodgkin/NHL) & Multiple Myeloma', 'Bleeding disorders (ITP, Haemophilia, vWD, DIC)', 'Blood grouping, cross-matching & transfusion reactions'] },
          { card: 'Card 3: Systemic Pathology', items: ['CVS: Atherosclerosis, IHD/MI, Rheumatic heart disease, Infective endocarditis', 'Respiratory: Pneumonia, TB, COPD, Asthma, Bronchogenic carcinoma', 'GIT & Hepatobiliary: Peptic ulcer, IBD, Colorectal CA, Viral hepatitis, Cirrhosis, HCC', 'Renal: Glomerulonephritis, Nephrotic/Nephritic syndromes, Pyelonephritis, RCC', 'Endocrine, Breast, Female/Male Genital & CNS Pathology'] }
        ],
        practicals_ospe: [
          'Histopathology slide identification (TB granuloma, Squamous cell CA, Adenocarcinoma, Fibroadenoma, Fatty liver, Cirrhosis, Acute appendicitis)',
          'Gross museum specimens (Atherosclerotic aorta, Cirrhotic liver, Fibroid uterus, Polycystic kidney, Gallstones)',
          'Haematology peripheral blood film (PBF) & bone marrow reports + Urine R/M/E, CSF & Body fluid analysis (OSPE)'
        ],
        recommendedBooks: [
          'Robbins & Cotran Pathologic Basis of Disease / Robbins Basic Pathology',
          'Harsh Mohan Textbook of Pathology / Khaleque Practical Pathology (BD Standard!)',
          'Pathoma Fundamentals of Pathology (Reference)'
        ],
        videoChannels: [
          { name: 'Medicosis Perfectionalis (Haematology & Pathology)', url: 'https://www.youtube.com/@MedicosisPerfectionalis' },
          { name: 'Ninja Nerd Pathology', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
          { name: 'Washington Deceit / PathologyOutlines Free', url: 'https://www.pathologyoutlines.com/' }
        ]
      },
      {
        code: '03_Microbiology_and_Immunology',
        name: 'Microbiology, Parasitology, Virology & Immunology',
        marks: { total: 300, written_mcq_saq: 90, formative: 10, oral_viva: 100, practical_ospe: 100 },
        cards: [
          { card: 'Card 1: General Bacteriology & Sterilization', items: ['Bacterial structure, spores, plasmids & genetics', 'Sterilization & disinfection (autoclave, hot air oven, chemical agents)', 'Antimicrobial resistance (MRSA, ESBL, MDR-TB) & culture media'] },
          { card: 'Card 2: Immunology', items: ['Innate vs adaptive immunity, antigens, immunoglobulins (IgG/A/M/D/E) & complement', 'MHC, T/B lymphocytes & cytokines', 'Hypersensitivity Types I–IV, autoimmunity, immunodeficiency & vaccines'] },
          { card: 'Card 3: Systemic Bacteriology', items: ['Gram-positive cocci & bacilli: Staphylococcus, Streptococcus, Pneumococcus, Corynebacterium, Bacillus, Clostridium', 'Gram-negative cocci & bacilli: Neisseria, E. coli, Salmonella, Shigella, Vibrio cholerae, Pseudomonas, H. pylori', 'Mycobacterium tuberculosis & leprae, Spirochaetes (Treponema pallidum), Chlamydia & Rickettsia'] },
          { card: 'Card 4: Parasitology, Virology & Mycology', items: ['Protozoa: Entamoeba histolytica, Giardia, Plasmodium (Malaria), Leishmania (Kala-azar), Toxoplasma', 'Helminths: Ascaris, Hookworm, Enterobius, Taenia, Echinococcus, Wuchereria bancrofti', 'DNA/RNA Viruses: Hepatitis A–E, HIV, Dengue, Rabies, Polio, Measles, Influenza, SARS-CoV-2, Herpes, HPV', 'Superficial, subcutaneous & systemic fungi (Candida, Aspergillus, Cryptococcus, Dermatophytes)'] }
        ],
        practicals_ospe: [
          'Gram staining, Ziehl-Neelsen (AFB) staining & Albert staining',
          'Culture plate identification (Blood agar, MacConkey agar, Chocolate agar, LJ medium, TCBS) & Biochemical tests (Catalase, Coagulase, Oxidase, TSI)',
          'Stool microscopy (ova/cysts), Peripheral blood smear for Malarial parasite & LD bodies, Serology (Widal, VDRL, ICT for HBsAg/Dengue/Malaria)'
        ],
        recommendedBooks: [
          'Levinson Review of Medical Microbiology and Immunology (Lange)',
          'Jawetz, Melnick & Adelberg Medical Microbiology / Paniker Parasitology',
          '[FREE LOCAL PDF] OpenStax Microbiology (CC-BY)',
          '[FREE LOCAL PDF] WHO Basic Laboratory Procedures in Clinical Bacteriology'
        ],
        videoChannels: [
          { name: 'Ninja Nerd Immunology & Microbiology', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
          { name: 'Osmosis Microbiology & Infectious Diseases', url: 'https://www.youtube.com/@osmosis' }
        ]
      }
    ]
  },
  {
    phase: 'Phase IV (Final Professional MBBS — 1.5 Years + Internship)',
    folder: '04_Phase_4_Final_Prof',
    totalMarks: 1500,
    subjects: [
      {
        code: '01_Medicine_and_Allied',
        name: 'Medicine & Allied (Internal Medicine, Paediatrics, Psychiatry, Dermatology)',
        marks: { total: 500, written_mcq_saq: 180, formative: 20, oral_viva: 100, practical_ospe: 200 },
        cards: [
          { card: 'Internal Medicine Core Systems', items: ['Cardiology (HTN, IHD/ACS, Heart Failure, Valvular HD, IE, Arrhythmias)', 'Respiratory (Pneumonia, TB, Asthma, COPD, Pleural Effusion, Bronchogenic CA)', 'GI & Hepatology (PUD, CLD/Cirrhosis, Portal HTN, Hepatitis, IBD, Pancreatitis)', 'Nephrology (AKI, CKD, Glomerulonephritis, Nephrotic Syndrome, UTI)', 'Neurology (Stroke, Epilepsy, Meningitis, GBS, Parkinsonism, Myasthenia Gravis)', 'Endocrinology (DM, DKA, Thyroid disorders, Cushing, Addison)', 'Rheumatology & Haematology (RA, SLE, Gout, Anaemias, Leukaemias)', 'Infectious Diseases (Enteric fever, Dengue, Malaria, Kala-azar, Sepsis, COVID-19)'] },
          { card: 'Paediatrics & Neonatology', items: ['Neonatal resuscitation, Birth asphyxia, Neonatal jaundice, Sepsis, RDS', 'Growth, development, PEM (SAM/MAM) & EPI immunization', 'ARI/Pneumonia, Acute watery diarrhoea (ORS/Zinc), Rheumatic fever, Congenital heart disease, Nephrotic syndrome, Febrile seizures, Meningitis'] },
          { card: 'Dermatology & Psychiatry', items: ['Scabies, Eczema, Psoriasis, Fungal infections, Pemphigus, Leprosy, STIs', 'Depression, Schizophrenia, Bipolar disorder, Anxiety/OCD, Substance abuse'] }
        ],
        practicals_ospe: [
          'Long Case (History + Full Systemic Exam + Differential Diagnosis + Management Plan)',
          'Short Cases (CVS murmur/apex, Respiratory pleural effusion/consolidation, Abdomen hepatosplenomegaly/ascites, CNS hemiplegia/cranial nerves, Thyroid, Lymphadenopathy)',
          'Clinical OSCE: ECG interpretation, Chest X-ray, ABG, Spirometry, Fundoscopy, Lab charts, Drugs & Communication stations'
        ],
        recommendedBooks: [
          'Davidson Principles and Practice of Medicine',
          'Macleod Clinical Examination & Abdullah Short Cases / Long Cases in Clinical Medicine (BD Gold Standard!)',
          'MR Khan Essence of Paediatrics (BD Standard!) & Ghai Essential Pediatrics',
          '[FREE LOCAL PDF] WHO Pocket Book of Hospital Care for Children & WHO mhGAP v2.0',
          '[FREE LOCAL PDF] OpenStax Medical-Surgical & Psychiatric Care (CC-BY)'
        ],
        videoChannels: [
          { name: 'Geeky Medics (Clinical Examination & OSCE)', url: 'https://www.youtube.com/@geekymedics' },
          { name: 'Zero to Finals (Internal Medicine & Paediatrics)', url: 'https://www.youtube.com/@ZerotoFinals' },
          { name: 'Strong Medicine (ECG, ABG, Clinical Reasoning)', url: 'https://www.youtube.com/@StrongMedicine' },
          { name: 'Axis Medical School (BD Final Prof Medicine)', url: 'https://www.youtube.com/@AxisMedicalSchool' }
        ]
      },
      {
        code: '02_Surgery_and_Allied',
        name: 'Surgery & Allied (General Surgery, Orthopaedics, Ophthalmology, ENT, Urology, Anaesthesia)',
        marks: { total: 500, written_mcq_saq: 180, formative: 20, oral_viva: 100, practical_ospe: 200 },
        cards: [
          { card: 'General & Systemic Surgery', items: ['Fluid/electrolytes, Shock, Blood transfusion, Wound healing, Burns, Surgical infections & Trauma (ATLS)', 'Thyroid, Parathyroid, Breast (Fibroadenoma, Carcinoma Breast), Salivary glands', 'Hernia (Inguinal, Femoral, Incisional), Acute abdomen (Appendicitis, Perforation, Intestinal obstruction, Cholecystitis, Pancreatitis)', 'Colorectal CA, Haemorrhoids, Fistula-in-ano, Fissure, Portal HTN', 'Urology (BPH, Renal/Ureteric stones, Hydrocele, Testicular tumors, Haematuria)'] },
          { card: 'Orthopaedics & Trauma', items: ['Fracture healing, Open vs closed fractures, Complications (Compartment syndrome, Fat embolism, Malunion)', 'Common fractures (Colles, Supracondylar, Neck of femur, Shaft femur/tibia)', 'Osteomyelitis, Septic arthritis, Bone tumors (Osteosarcoma, Ewing, Giant cell), TB spine (Pott disease)'] },
          { card: 'Ophthalmology & ENT', items: ['Eye: Cataract, Glaucoma, Red eye, Corneal ulcer, Conjunctivitis, Diabetic/Hypertensive retinopathy, Refractive errors', 'ENT: CSOM, ASOM, Otitis externa, Epistaxis, Sinusitis, Nasal polyp, Tonsillitis, Stridor, Tracheostomy, Head & neck malignancies'] }
        ],
        practicals_ospe: [
          'Long Case & Short Cases (Thyroid swelling, Breast lump, Inguinal hernia, Hydrocele, Varicose veins, Chronic ulcer, Lipoma/Sebaceous cyst, Lump in abdomen)',
          'Surgical instruments, Sutures/catheters/drains (Foley, NG tube, Chest drain), X-rays (Pneumoperitoneum, Intestinal obstruction, KUB stones, Fractures) & Surgical pathology specimens (OSCE)'
        ],
        recommendedBooks: [
          'Bailey & Love Short Practice of Surgery',
          'S. Das Manual on Clinical Surgery & Browse Introduction to Symptoms & Signs of Surgical Disease',
          'Apley System of Orthopaedics, Parsons/Khurana Ophthalmology, Dhingra Diseases of ENT',
          '[FREE LOCAL PDF] OpenStax Clinical Procedures & Bedside Skills (CC-BY)'
        ],
        videoChannels: [
          { name: 'TeachMeSurgery & Geeky Medics Surgical OSCE', url: 'https://teachmesurgery.com/' },
          { name: 'Zero to Finals Surgery', url: 'https://www.youtube.com/@ZerotoFinals' },
          { name: 'Axis Medical School (BD Final Prof Surgery)', url: 'https://www.youtube.com/@AxisMedicalSchool' }
        ]
      },
      {
        code: '03_Obstetrics_and_Gynaecology',
        name: 'Obstetrics & Gynaecology',
        marks: { total: 500, written_mcq_saq: 180, formative: 20, oral_viva: 100, practical_ospe: 200 },
        cards: [
          { card: 'Obstetrics', items: ['Antenatal care, Physiological changes in pregnancy & Pelvis/Fetal skull', 'Normal labour (Stages, Mechanism, Partograph, Active management of 3rd stage)', 'Hypertensive disorders (Pre-eclampsia, Eclampsia — MgSO₄ Pritchard regimen), GDM, Anaemia in pregnancy', 'Antepartum haemorrhage (Placenta praevia, Abruptio placentae) & Postpartum haemorrhage (PPH)', 'Malpresentations (Breech, Transverse), Multiple pregnancy, PROM, Preterm labour, IUGR, Obstructed labour & Caesarean section', 'Normal & abnormal puerperium (Puerperal sepsis)'] },
          { card: 'Gynaecology & Family Planning', items: ['Normal menstrual cycle, AUB/DUB, Amenorrhoea, PCOS & Dysmenorrhoea', 'Uterine fibroid (Leiomyoma), Endometriosis, Adenomyosis & Pelvic organ prolapse (UVP)', 'PID, Vaginal discharge, Infertility evaluation & Contraception (OCP, IUCD, Implants, Sterilization)', 'Gynaecological oncology: Cervical CA (Screening VIA/Pap/HPV), Endometrial CA, Ovarian tumors, Gestational trophoblastic disease (Hydatidiform mole/Choriocarcinoma)'] }
        ],
        practicals_ospe: [
          'Obstetric Long Case & Short Case (Abdominal Leopold manoeuvres, SFH, FHS, Pelvimetry, Dummy & Pelvis normal/breech delivery mechanism)',
          'Gynaecological Long Case (Fibroid, Ovarian cyst, UV Prolapse, CA Cervix)',
          'Instruments (Sims speculum, Cusco speculum, Vulsellum, Sponge holder, Episiotomy scissors, Outlet forceps, Vacuum extractor), Drugs (Oxytocin, Misoprostol, MgSO₄, Methyldopa), CTG & USG interpretation'
        ],
        recommendedBooks: [
          'DC Dutta Textbook of Obstetrics & Textbook of Gynecology (Bangladesh MBBS Standard!)',
          'Jeffcoate Principles of Gynaecology / Williams Obstetrics (Reference)',
          '[FREE LOCAL PDF] WHO Managing Complications in Pregnancy and Childbirth (2nd Ed)',
          '[FREE LOCAL PDF] RCOG Green-top Guidelines (Downloaded in 02_UK/04_MRCOG_DRCOG/)',
          '[FREE LOCAL PDF] OpenStax Maternal-Newborn Obstetrics Care (CC-BY)'
        ],
        videoChannels: [
          { name: 'Zero to Finals OB/GYN', url: 'https://www.youtube.com/@ZerotoFinals' },
          { name: 'TeachMeObGyn', url: 'https://teachmeobgyn.com/' },
          { name: 'Axis Medical School (BD Final Prof Obs & Gynae)', url: 'https://www.youtube.com/@AxisMedicalSchool' }
        ]
      }
    ]
  }
];

const INTERNATIONAL_VIDEO_PLAYLISTS = [
  { exam: 'BCPS FCPS Part 1 & BSMMU Residency (BD)', channels: [
    { name: 'GENESIS Official YouTube (FCPS & Residency)', url: 'https://www.youtube.com/@GENESISPG' },
    { name: 'Synapse Medical Academy YouTube', url: 'https://www.youtube.com/@SynapseMedicalAcademy' },
    { name: 'MediVerse Bangladesh YouTube', url: 'https://www.youtube.com/@MediVerseBD' },
    { name: 'Axis Medical School (MBBS + PG)', url: 'https://www.youtube.com/@AxisMedicalSchool' }
  ]},
  { exam: 'USMLE Step 1, Step 2 CK & Step 3 (USA)', channels: [
    { name: 'Ninja Nerd (Systems Physiology, Path & Pharm)', url: 'https://www.youtube.com/@NinjaNerdOfficial' },
    { name: 'Dirty Medicine (High-Yield USMLE Mnemonics & Ethics)', url: 'https://www.youtube.com/@DirtyMedicine' },
    { name: 'Randy Neil MD (USMLE Biostatistics Gold Standard)', url: 'https://www.youtube.com/@RandyNeilMD' },
    { name: 'Divine Intervention Podcasts (Step 2 CK & Step 3 High-Yield)', url: 'https://divineinterventionpodcasts.com/' },
    { name: 'Osmosis Free Medical Lectures', url: 'https://www.youtube.com/@osmosis' }
  ]},
  { exam: 'UKMLA / PLAB & UK Royal Colleges (MRCP, MRCS, MRCOG, MRCPCH)', channels: [
    { name: 'Geeky Medics (PLAB 2, PACES, MRCS OSCE, MRCOG Pt 3)', url: 'https://www.youtube.com/@geekymedics' },
    { name: 'Zero to Finals (UKMLA, PLAB 1, MRCP, MRCOG, MRCPCH)', url: 'https://www.youtube.com/@ZerotoFinals' },
    { name: 'Quesmed & Pastest Free YouTube Webinars', url: 'https://www.youtube.com/@Pastest' },
    { name: 'Radiopaedia Lectures (FRCR Radiology & Imaging)', url: 'https://www.youtube.com/@Radiopaedia' },
    { name: 'Life in the Fast Lane — LITFL (FRCEM, FRCA, ECG)', url: 'https://litfl.com/' }
  ]},
  { exam: 'India NEET-PG / INI-CET / FMGE & Pakistan CPSP FCPS', channels: [
    { name: 'Marrow Free Revision Videos (19 MBBS/PG Subjects)', url: 'https://www.youtube.com/@MarrowMed' },
    { name: 'PrepLadder Medical Free Rapid Revision', url: 'https://www.youtube.com/@PrepLadderMedPG' },
    { name: 'Dr. Najeeb Medical Lectures (Core Concepts for FCPS/USMLE)', url: 'https://www.youtube.com/@DoctorNajeeb' }
  ]},
  { exam: 'OET Medicine (Global Medical English)', channels: [
    { name: 'Official OET YouTube Channel (Medicine Role-Play & Letters)', url: 'https://www.youtube.com/@OfficialOET' },
    { name: 'E2 OET Medicine Free Lessons', url: 'https://www.youtube.com/@E2OET' }
  ]}
];

// Write subject-specific Blueprint, Cards, Items, Practicals & Video Guides directly inside each MBBS Phase folder!
for (const ph of MBBS_PHASES) {
  for (const subj of ph.subjects) {
    const subjDir = path.join(MBBS_DIR, ph.folder, ph.folder.replace(/^\d+_/, ''), subj.code);
    fs.mkdirSync(subjDir, { recursive: true });
    for (const sub of ['Books_And_Atlases', 'Items_Cards_And_Syllabi', 'Notes_And_Sheets', 'Practicals_OSPE_OSCE', 'Prof_Questions_2015_2026']) {
      fs.mkdirSync(path.join(subjDir, sub), { recursive: true });
    }

    const md = [
      `# Bangladesh MBBS — ${ph.phase}`,
      `## ${subj.name}`,
      '',
      `> **Official BMDC Curriculum 2021 Marks Distribution:** Total **${subj.marks.total}** (Written MCQ+SAQ: ${subj.marks.written_mcq_saq} | Formative: ${subj.marks.formative} | Oral/Viva: ${subj.marks.oral_viva} | Practical/OSPE/OSCE: ${subj.marks.practical_ospe})`,
      '',
      '---',
      '',
      '### 1. Complete Card & Item Breakdown',
      ...subj.cards.flatMap(c => [
        `#### ${c.card}`,
        ...c.items.map((it, i) => `${i + 1}. ${it}`),
        ''
      ]),
      '### 2. Practical / OSPE / OSCE / Clinical Ward Checklist',
      ...subj.practicals_ospe.map(p => `- [ ] ${p}`),
      '',
      '### 3. Prescribed & Free Open Textbooks',
      ...subj.recommendedBooks.map(b => `- ${b}`),
      '',
      '### 4. Verified Video Lectures & Playlists',
      ...subj.videoChannels.map(v => `- **${v.name}:** ${v.url}`),
      ''
    ].join('\n');

    fs.writeFileSync(path.join(subjDir, 'Items_Cards_And_Syllabi', `${subj.code}_BMDC_2021_Cards_Items_Practicals_And_Videos.md`), md, 'utf8');
  }
}

// Write consolidated JSON + Master Markdown Guide
const payload = {
  generatedAt: new Date().toISOString(),
  curriculum: 'BMDC Bangladesh MBBS Curriculum 2021 (Phase I to Phase IV + 1-Year Rotatory Internship)',
  affiliatingUniversities: ['University of Dhaka (DU)', 'Rajshahi University (RU)', 'Chittagong Medical University (CMU/CU)', 'Sylhet Medical University (SMU/SUST)', 'Sheikh Hasina Medical University (SHMU)', 'Bangladesh Medical University (BMU/BSMMU)'],
  mbbsPhases: MBBS_PHASES,
  internationalVideoPlaylists: INTERNATIONAL_VIDEO_PLAYLISTS
};

fs.writeFileSync(path.join(META_DIR, 'medical_mbbs_curriculum_and_videos.json'), JSON.stringify(payload, null, 2));
fs.writeFileSync(path.join(ROOT, 'data', 'medical_mbbs_curriculum_and_videos.json'), JSON.stringify(payload, null, 2));

const docMd = [
  '# Bangladesh MBBS (BMDC Curriculum 2021 — Phase I to IV) & Global Medical Video Lectures Index',
  '',
  '> Complete Phase-by-Phase, Subject-by-Subject Card & Item Lists, Prof Exam Mark Distributions (DU, RU, CU/CMU, SUST/SMU), Practical/OSPE/OSCE Checklists, Prescribed Textbooks, and Verified Free Video Lecture Channels for Bangladesh MBBS and All International Medical Exams.',
  '',
  '## 1. Bangladesh MBBS 4-Phase Structure Summary',
  '',
  '| Phase | Duration | Core Subjects | Prof Exam Total Marks |',
  '|---|---|---|---:|',
  '| **Phase I (1st Prof)** | 1.5 Years | Anatomy (500), Physiology (400), Biochemistry (400) | **1,300** |',
  '| **Phase II (2nd Prof)** | 1 Year | Pharmacology & Therapeutics (300), Forensic Medicine & Toxicology (300) | **600** |',
  '| **Phase III (3rd Prof)** | 1 Year | Community Medicine & Public Health (300), Pathology (300), Microbiology (300) | **900** |',
  '| **Phase IV (Final Prof)** | 1.5 Years | Medicine & Allied (500), Surgery & Allied (500), Obstetrics & Gynaecology (500) | **1,500** |',
  '| **Internship** | 1 Year | Compulsory Rotatory Clinical Internship (Medicine, Surgery, OB/GYN, Paeds, Eye, ENT, Emergency, Upazila Health Complex) | Logbook |',
  '',
  ...MBBS_PHASES.flatMap(ph => [
    `---`,
    `## ${ph.phase}`,
    ...ph.subjects.flatMap(s => [
      `### ${s.name} (${s.marks.total} Marks)`,
      `- **Marks:** Written MCQ+SAQ ${s.marks.written_mcq_saq} | Formative ${s.marks.formative} | Viva ${s.marks.oral_viva} | Practical/OSPE/OSCE ${s.marks.practical_ospe}`,
      `- **Cards (${s.cards.length}):** ${s.cards.map(c => c.card).join(' · ')}`,
      `- **Key Practicals/OSCE:** ${s.practicals_ospe.join(' | ')}`,
      `- **Books:** ${s.recommendedBooks.join(' · ')}`,
      `- **Video Lectures:** ${s.videoChannels.map(v => `[${v.name}](${v.url})`).join(' · ')}`,
      ''
    ])
  ]),
  '---',
  '## 2. Verified Video Lectures & Coaching Channels for All National & International Medical Exams',
  '',
  ...INTERNATIONAL_VIDEO_PLAYLISTS.flatMap(g => [
    `### ${g.exam}`,
    ...g.channels.map(c => `- **${c.name}:** ${c.url}`),
    ''
  ])
].join('\n');

fs.writeFileSync(path.join(META_DIR, 'BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md'), docMd, 'utf8');
fs.writeFileSync(path.join(ROOT, 'docs', 'BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md'), docMd, 'utf8');

console.log('=== BANGLADESH MBBS PHASE 1-4 BLUEPRINTS, CARDS, PRACTICALS & VIDEO INDEX GENERATED ===');
console.log('Generated 11 subject-level BMDC 2021 guides + data/medical_mbbs_curriculum_and_videos.json + docs/BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md');
