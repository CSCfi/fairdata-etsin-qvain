// status values: 'fetched' | 'accepted' | 'declined'
export const PLACEHOLDER_DATASETS = [
  {
    id: 'retriever-placeholder-1',
    title: 'Finnish Climate Observations 1959–2024',
    organization: 'Finnish Meteorological Institute',
    fieldOfScience: 'Natural sciences',
    description:
      'Long-term daily temperature, precipitation, and wind measurements from 500+ weather stations across Finland. ' +
      'Suitable for climate change research and regional impact assessment.',
    accessType: 'Open',
    keywords: ['climate', 'meteorology', 'temperature', 'Finland'],
    modified: '2024-11-01',
    status: 'fetched',
  },
  {
    id: 'retriever-placeholder-2',
    title: 'Finnish National Population Health Survey 2022',
    organization: 'National Institute for Health and Welfare (THL)',
    fieldOfScience: 'Medical and health sciences',
    description:
      'Representative survey data on self-reported health, lifestyle factors, and chronic conditions collected from ' +
      '15 000 Finnish adults. Data access requires application.',
    accessType: 'Restricted',
    keywords: ['health', 'population', 'survey', 'epidemiology'],
    modified: '2023-06-15',
    status: 'accepted',
  },
  {
    id: 'retriever-placeholder-3',
    title: 'Finnish Text Corpus — News and Social Media 2015–2023',
    organization: 'University of Helsinki, Language Technology Group',
    fieldOfScience: 'Humanities',
    description:
      'Large-scale Finnish language corpus covering news articles and social media posts. ' +
      'Annotated for part-of-speech, named entities, and sentiment. Suitable for NLP research.',
    accessType: 'Open',
    keywords: ['Finnish', 'NLP', 'corpus', 'language'],
    modified: '2024-01-20',
    status: 'accepted',
  },
  {
    id: 'retriever-placeholder-4',
    title: 'Urban Mobility Patterns in Helsinki Metropolitan Area',
    organization: 'Aalto University, Department of Built Environment',
    fieldOfScience: 'Social sciences',
    description:
      'GPS trajectory dataset collected from 3 000 participants over 12 months. ' +
      'Includes trip modes, origins/destinations, and time-of-day breakdowns. Fully anonymised.',
    accessType: 'Embargo',
    keywords: ['mobility', 'urban', 'GPS', 'transport'],
    modified: '2024-05-30',
    status: 'fetched',
  },
  {
    id: 'retriever-placeholder-5',
    title: 'Whole-Genome Sequencing Cohort — FinnGen Release 12',
    organization: 'Institute for Molecular Medicine Finland (FIMM)',
    fieldOfScience: 'Medical and health sciences',
    description:
      'Genomic data and disease endpoints for 500 000 Finnish biobank participants. ' +
      'Includes GWAS summary statistics and variant annotations. Access via controlled-access portal.',
    accessType: 'Restricted',
    keywords: ['genomics', 'biobank', 'GWAS', 'Finland'],
    modified: '2024-09-10',
    status: 'fetched',
  },
  {
    id: 'retriever-placeholder-6',
    title: 'Baltic Sea Water Quality Monitoring 2000–2023',
    organization: 'Finnish Environment Institute (SYKE)',
    fieldOfScience: 'Natural sciences',
    description:
      'Water temperature, salinity, dissolved oxygen, and nutrient concentrations from monitoring stations ' +
      'in the Finnish coastal zone and open Baltic Sea.',
    accessType: 'Open',
    keywords: ['Baltic Sea', 'water quality', 'marine', 'environment'],
    modified: '2024-03-05',
    status: 'accepted',
  },
  {
    id: 'retriever-placeholder-7',
    title: 'Finnish Road Network Traffic Counts 2023',
    organization: 'Finnish Transport Infrastructure Agency',
    fieldOfScience: 'Social sciences',
    description:
      'Hourly vehicle counts at 3 500 automatic counting stations on the Finnish road network. ' +
      'Includes vehicle class breakdowns and seasonal variation analysis.',
    accessType: 'Open',
    keywords: ['traffic', 'transport', 'road network', 'Finland'],
    modified: '2024-08-12',
    status: 'declined',
  },
  {
    id: 'retriever-placeholder-8',
    title: 'Finnish Forest Inventory Data 2021',
    organization: 'Natural Resources Institute Finland (Luke)',
    fieldOfScience: 'Natural sciences',
    description:
      'National Forest Inventory sample plot data covering tree species composition, volume, growth, ' +
      'and site type across all Finnish forest land.',
    accessType: 'Open',
    keywords: ['forest', 'inventory', 'biomass', 'Finland'],
    modified: '2024-02-28',
    status: 'declined',
  },
]

export const PLACEHOLDER_FILTERS = {
  data_catalog: [
    { label: 'Fairdata IDA', count: 4 },
    { label: 'Fairdata ATT', count: 2 },
  ],
  access_type: [
    { label: 'Open', count: 3 },
    { label: 'Restricted', count: 2 },
    { label: 'Embargo', count: 1 },
  ],
  organization: [
    { label: 'Finnish Meteorological Institute', count: 1 },
    { label: 'National Institute for Health and Welfare (THL)', count: 1 },
    { label: 'University of Helsinki', count: 1 },
    { label: 'Aalto University', count: 1 },
    { label: 'FIMM', count: 1 },
    { label: 'Finnish Environment Institute (SYKE)', count: 1 },
  ],
  field_of_science: [
    { label: 'Natural sciences', count: 2 },
    { label: 'Medical and health sciences', count: 2 },
    { label: 'Humanities', count: 1 },
    { label: 'Social sciences', count: 1 },
  ],
  keyword: [
    { label: 'climate', count: 1 },
    { label: 'health', count: 1 },
    { label: 'genomics', count: 1 },
    { label: 'NLP', count: 1 },
    { label: 'environment', count: 1 },
    { label: 'mobility', count: 1 },
  ],
}