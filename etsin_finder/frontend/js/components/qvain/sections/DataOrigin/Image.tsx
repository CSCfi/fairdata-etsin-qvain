import styled from 'styled-components'

type ImageProps = {
  src: string
  src2x?: string
  disabled?: boolean
}

const Image = ({ src, src2x, disabled = false }: ImageProps) => {
  let srcSet: undefined | string
  if (src2x) {
    srcSet = `${src} 1x, ${src2x} 2x`
  }
  return (
    <ImageWrapper disabled={disabled}>
      <img alt="" src={src} srcSet={srcSet} />
    </ImageWrapper>
  )
}

type ImageWrapperProps = {
  disabled?: boolean
}

const ImageWrapper = styled.div<ImageWrapperProps>`
  width: 64px;
  height: 65px;
  margin: 0 0.5rem;
  padding: 0;
  display: flex;
  justify-content: center;
  flex-shrink: 0;
  > img {
    object-fit: contain;
    filter: grayscale(${p => (p.disabled ? '100%' : '0%')});
    opacity: ${p => (p.disabled ? '25%' : '100%')};
  }
`

export default Image
