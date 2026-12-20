import type { StyleSpecification } from 'maplibre-gl'

// The base map, built only from the Natural Earth files in public/map/

const file = (name: string) => ({
  type: 'geojson' as const,
  data: `${import.meta.env.BASE_URL}map/${name}.geojson`,
})

export const mapStyle: StyleSpecification = {
  version: 8,
  sources: {
    coastline: file('coastline'),
    lakes: file('lakes'),
    borders: file('borders'),
  },
  // Listed from bottom to top. Weather layers go underneath the first line layer.
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f2f3f0' } },
    { id: 'coastline', type: 'line', source: 'coastline', paint: { 'line-color': '#333', 'line-width': 0.7 } },
    { id: 'lakes', type: 'line', source: 'lakes', paint: { 'line-color': '#333', 'line-width': 0.5 } },
    { id: 'borders', type: 'line', source: 'borders', paint: { 'line-color': '#777', 'line-width': 0.5 } },
  ],
}
