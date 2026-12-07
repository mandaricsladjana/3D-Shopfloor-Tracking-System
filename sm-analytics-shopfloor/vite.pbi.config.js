// Builds the 3D shopfloor as a single script for the Power BI custom visual
// (../sm-analytics-powerbi/visual-shopfloor3d). Run: npx vite build -c vite.pbi.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: '../sm-analytics-powerbi/visual-shopfloor3d/lib',
    emptyOutDir: false,
    chunkSizeWarningLimit: 4000,
    lib: { entry: 'src/powerbi/visualEntry.jsx', formats: ['es'], fileName: () => 'shopfloor3d.js' },
  },
})
