import React, { useEffect, useRef, useState } from 'react'
import { LikeC4Model } from 'likec4/core/model'
import { layoutLikeC4Model } from 'likec4/layouts'
import { LikeC4ModelProvider, ReactLikeC4 } from 'likec4/react'
import { diagramData } from './compare.js'

export function Viewer({ base, target, view, comparison, changes, onSelect, onNavigate }) {
  const [result, setResult] = useState({})
  const controls = useRef(null)
  useEffect(() => {
    let current = true
    async function layout() {
      const data = diagramData(base, target, view, comparison, changes)
      const model = await layoutLikeC4Model(LikeC4Model.create(data))
      if (current) setResult({ model })
    }
    layout().catch(error => current && setResult({ error }))
    return () => { current = false }
  }, [base, target, view, comparison, changes])

  if (result.error) return <div role="alert" className="message">Layout failed. {result.error.message}</div>
  if (!result.model) return <div className="message" role="status">Drawing the architecture…</div>
  const displayedEdges = comparison.edges.filter(r => changes || r.status !== 'removed')
  return <>
    <LikeC4ModelProvider likec4model={result.model}>
      <ReactLikeC4 viewId={view} style={{ width: '100%', height: '100%' }}
        colorScheme="light" background="transparent" injectFontCss={false}
        fitViewPadding={32} controls={false} enableSearch={false} showNavigationButtons={false}
        onInitialized={({ xyflow }) => { controls.current = xyflow }}
        onNodeClick={node => onSelect(comparison.nodes.find(r => r.item.id === node.id))}
        onEdgeClick={edge => onSelect(displayedEdges[Number(edge.id.slice(4))])}
        onCanvasClick={() => onSelect(null)}
        onNavigateTo={onNavigate} />
    </LikeC4ModelProvider>
    <div className="zoom" role="group" aria-label="Zoom controls">
      <button title="Zoom in" aria-label="Zoom in" onClick={() => controls.current?.zoomIn()}>+</button>
      <button title="Zoom out" aria-label="Zoom out" onClick={() => controls.current?.zoomOut()}>−</button>
      <button title="Fit diagram" aria-label="Fit diagram" onClick={() => controls.current?.fitView({ padding: 0.12 })}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5" />
        </svg>
      </button>
    </div>
  </>
}
