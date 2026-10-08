export const data_catalog_ida = {
  id: 'urn:nbn:fi:att:data-catalog-ida',
  description: {
    en: 'Contains datasets that are stored in Fairdata IDA service',
    fi: 'Sisältää Fairdata IDA-palvelussa säilytettäviä tutkimusaineistoja',
  },
  publisher: {
    name: {
      en: 'Ministry of Education and Culture, Finland',
      fi: 'Opetus- ja kulttuuriministeriö',
    },
    homepage: [
      {
        url: 'https://www.fairdata.fi/',
        title: { en: 'Fairdata.fi', fi: 'Fairdata.fi' },
      },
    ],
  },
  logo: 'fairdata_tree_logo.svg',
  language: [
    {
      url: 'http://lexvo.org/id/iso639-3/fin',
      in_scheme: 'http://lexvo.org/id/',
      pref_label: { en: 'Finnish', fi: 'suomi', sv: 'finska' },
    },
    {
      url: 'http://lexvo.org/id/iso639-3/eng',
      in_scheme: 'http://lexvo.org/id/',
      pref_label: { en: 'English', fi: 'englanti', sv: 'engelska' },
    },
  ],
  title: {
    en: 'Fairdata IDA datasets',
    fi: 'Fairdata IDA-aineistot',
    sv: 'Fairdata forskningsdata',
  },
  dataset_versioning_enabled: true,
  is_external: false,
  dataset_groups_create: ['ida', 'fairdata_users', 'ida_catalog_service_users'],
  dataset_groups_update: ['ida', 'fairdata_users', 'ida_catalog_service_users'],
  dataset_groups_admin: ['ida', 'pas'],
  dataset_organization_admin_update: false,
  allow_download: true,
  allow_remote_resources: false,
  storage_services: ['ida'],
  publishing_channels: ['default', 'etsin', 'ttv', 'qvain'],
  allowed_pid_types: ['DOI', 'URN'],
  rems_enabled: true,
  data_services: [],
}

export const data_catalog_att = {
  id: 'urn:nbn:fi:att:data-catalog-att',
  description: {
    en: 'Contains datasets that contain data that is not stored in the Finnish Fairdata services',
    fi: 'Sisältää aineistoja, jotka sisältävät dataa, jota ei säilytetä Fairdata-palveluissa',
  },
  publisher: {
    name: {
      en: 'Ministry of Education and Culture, Finland',
      fi: 'Opetus- ja kulttuuriministeriö',
    },
    homepage: [
      {
        url: 'https://www.fairdata.fi/',
        title: { en: 'Fairdata.fi', fi: 'Fairdata.fi' },
      },
    ],
  },
  logo: 'fairdata_tree_logo.svg',
  language: [
    {
      url: 'http://lexvo.org/id/iso639-3/fin',
      in_scheme: 'http://lexvo.org/id/',
      pref_label: { en: 'Finnish', fi: 'suomi', sv: 'finska' },
    },
    {
      id: 'ec748146-3403-4a7f-adfe-bdbb1b889372',
      url: 'http://lexvo.org/id/iso639-3/eng',
      in_scheme: 'http://lexvo.org/id/',
      pref_label: { en: 'English', fi: 'englanti', sv: 'engelska' },
    },
  ],
  title: {
    en: 'Fairdata general register',
    fi: 'Fairdata yleiskatalogi',
    sv: 'Fairdata allmänt register',
  },
  dataset_versioning_enabled: true,
  is_external: false,
  dataset_groups_create: ['fairdata_users'],
  dataset_groups_update: ['fairdata_users'],
  dataset_groups_admin: [],
  dataset_organization_admin_update: false,
  allow_download: false,
  allow_remote_resources: true,
  storage_services: [],
  publishing_channels: ['default', 'etsin', 'ttv', 'qvain'],
  allowed_pid_types: ['URN'],
  rems_enabled: false,
  data_services: [],
}

export const data_catalog_daas = {
  id: 'urn:nbn:fi:att:data-catalog-daas',
  description: {},
  publisher: {
    name: {
      en: 'Ministry of Education and Culture, Finland',
      fi: 'Opetus- ja kulttuuriministeriö',
    },
    homepage: [
      {
        id: 'bc89fa48-d027-43aa-87eb-4fc029c9dce8',
        url: 'https://www.fairdata.fi/',
        title: {
          en: 'Fairdata.fi',
          fi: 'Fairdata.fi',
        },
      },
    ],
  },
  language: [
    {
      id: 'c757dc29-552d-48b2-9efc-4d53b939a7ef',
      url: 'http://lexvo.org/id/iso639-3/fin',
      in_scheme: 'http://lexvo.org/id/',
      pref_label: {
        en: 'Finnish',
        fi: 'suomi',
        sv: 'finska',
      },
    },
    {
      id: 'ec748146-3403-4a7f-adfe-bdbb1b889372',
      url: 'http://lexvo.org/id/iso639-3/eng',
      in_scheme: 'http://lexvo.org/id/',
      pref_label: {
        en: 'English',
        fi: 'englanti',
        sv: 'engelska',
      },
    },
  ],
  title: {
    en: 'Dataset as a Service datasets',
    fi: 'Dataset as a Service-aineistot',
    sv: 'Dataset as a Service forskningsdata',
  },
  dataset_versioning_enabled: true,
  is_external: false,
  dataset_groups_create: ['daas', 'daas_catalog_service_users'],
  dataset_groups_update: ['fairdata_users', 'daas', 'daas_catalog_service_users'],
  dataset_groups_admin: ['daas'],
  dataset_organization_admin_update: true,
  allow_download: false,
  allow_remote_resources: true,
  storage_services: [],
  publishing_channels: ['default', 'etsin', 'ttv', 'qvain'],
  allowed_pid_types: ['URN'],
  rems_enabled: false,
  data_services: [
    {
      id: 'LUMI-AIF',
      pref_label: {
        en: 'LUMI AI Factory',
        fi: 'LUMI AI Factory',
      },
    },
    {
      id: 'other',
      pref_label: {
        en: 'other data service',
        fi: 'muu datapalvelu',
      },
    },
  ],
}
