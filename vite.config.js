import { defineConfig } from 'vite';

// base './' 讓 dist/ 可以直接放到任何靜態網站或子路徑。
// Phaser 本身約 1.2 MB，提高大小警告門檻避免每次打包都跳警告。
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1600 } });
