// A nested pair of square grids. Every other point survives each octave.
export function dotGrid(zoom, x, y) {
  const octave = Math.log2(zoom)
  const fraction = octave - Math.floor(octave)
  const pitch = 21 * 2 ** fraction
  const mix = fraction * fraction * (3 - 2 * fraction)
  const layer = (step, alpha) => {
    const pos = v => (v * zoom % step - step / 2) + 'px'
    return [step + 'px ' + step + 'px', pos(x) + ' ' + pos(y), alpha]
  }
  return [layer(pitch, .37 * (1-mix)/(1-.37*mix)), layer(pitch/2, .37*mix)]
}
export function bindGrid(api, surface) {
  if (!api || !surface) return
  const paper=surface.closest('.workspace')||surface
  let last
  function sync(){
    const {zoom, scrollX, scrollY} = api.getAppState()
    const offset=surface.offsetTop+surface.parentElement.offsetTop-paper.offsetTop
    const key=[zoom.value,scrollX,scrollY,offset].join('/')
    if(last===key)return
    last=key
    const layers=dotGrid(zoom.value,scrollX,scrollY+offset/zoom.value)
    paper.style.setProperty('--grid-size',layers.map(l=>l[0]).join(','))
    paper.style.setProperty('--paper-origin',layers.map(l=>l[1]).join(','))
    paper.style.setProperty('--coarse',layers[0][2])
    paper.style.setProperty('--fine',layers[1][2])
  }
  sync()
  const a=api.onScrollChange(sync), b=api.onChange(sync)
  return ()=>{a(); b()}
}
