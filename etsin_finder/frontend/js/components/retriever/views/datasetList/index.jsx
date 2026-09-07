import PropTypes from 'prop-types'
import styled from 'styled-components'

import Translate from '@/utils/Translate'
import DatasetCard from './datasetCard'

function DatasetList({ datasets }) {
  if (!datasets.length) {
    return <Translate component={NoResults} content="retriever.list.empty" />
  }
  return (
    <div>
      {datasets.map(ds => (
        <DatasetCard key={ds.id} dataset={ds} />
      ))}
    </div>
  )
}

DatasetList.propTypes = {
  datasets: PropTypes.array.isRequired,
}

export default DatasetList

const NoResults = styled.p`
  color: ${p => p.theme.color.gray};
  font-style: italic;
  margin-top: 2em;
`
