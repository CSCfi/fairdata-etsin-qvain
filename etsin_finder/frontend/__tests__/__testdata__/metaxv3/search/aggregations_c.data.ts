const aggregations = {
  data_catalog: {
    query_parameter: 'facet_data_catalog',
    hits: [],
  },
  access_type: {
    query_parameter: 'facet_access_type',
    hits: [],
  },
  organization: {
    query_parameter: 'facet_organization',
    hits: [],
  },
  creator: {
    query_parameter: 'facet_creator',
    hits: [],
  },
  field_of_science: {
    query_parameter: 'facet_field_of_science',
    hits: [],
  },
  keyword: {
    query_parameter: 'facet_keyword',
    hits: [],
  },
  infrastructure: {
    query_parameter: 'facet_infrastructure',
    hits: [],
  },
  file_type: {
    query_parameter: 'facet_file_type',
    hits: [],
  },
  project: {
    query_parameter: 'facet_project',
    hits: [],
  },
}

export default aggregations
