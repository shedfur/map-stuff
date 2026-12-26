// Resolve against the displayed layers so previews never revive filtered geometry.
export function resolveHighlight(layers, hovered, preview, selected) {
  const find = (id) => id && layers.find(l => l._id === id)
  const row = find(hovered) || (preview && layers.find(l => l[preview.field] === preview.id))
  const target = row || find(selected)
  if (!target) return null
  return {
    category: target.category,
    project: target.project,
    section: row && !hovered && preview?.field === 'project' ? null : target.component || target._id
  }
}

export function emphasis(layer, target) {
  if (!target) return { boost: 0, opacity: 1 }
  if (target.section === (layer.component || layer._id)) return { boost: 1.5, opacity: 1 }
  if (target.project && layer.project === target.project) return { boost: .5, opacity: 1 }
  return { boost: 0, opacity: layer.category === target.category ? .25 : .15 }
}

// Interpolate only changed layers. A new hover starts where the last frame left off.
export function transition(map, layers, target) {
  const changes = []
  for (const layer of layers) {
    if (!layer._id) continue
    const feature = {source:'routes', id:layer._id}
    const {boost=0,opacity=1}=map.getFeatureState(feature)
    const end=emphasis(layer,target)
    if(boost!==end.boost || opacity!==end.opacity) changes.push({feature,boost,opacity,end})
  }
  if (!changes.length) return
  const start=performance.now()
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame
  function draw(now){
    const t=reduced?1:Math.max(0,Math.min(1,(now-start)/180))
    const ease=t*t*(3-2*t)
    for(const {feature,boost,opacity,end} of changes){
      map.setFeatureState(feature,t===1?end:{
        boost:boost+(end.boost-boost)*ease,
        opacity:opacity+(end.opacity-opacity)*ease
      })
    }
    if(t<1)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  return ()=>cancelAnimationFrame(frame)
}
