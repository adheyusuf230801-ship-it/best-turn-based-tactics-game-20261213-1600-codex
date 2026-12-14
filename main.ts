import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyDir(src: string, dest: string) {
    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDir(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

async function run() {
    console.log('Building Emberfall Banner...');
    
    if (fs.existsSync(outputDir)) {
        fs.rmSync(outputDir, { recursive: true, force: true });
    }
    fs.mkdirSync(outputDir, { recursive: true });

    // Copy game files
    const gameSrc = path.join(__dirname, 'game');
    const gameDest = path.join(outputDir, 'game');
    copyDir(gameSrc, gameDest);

    // Ensure screenshots dir exists
    const shotsDest = path.join(outputDir, 'screenshots');
    if (!fs.existsSync(shotsDest)) {
        fs.mkdirSync(shotsDest, { recursive: true });
    }
    
    const shotsSrc = path.join(__dirname, 'screenshots');
    if (fs.existsSync(shotsSrc) && fs.readdirSync(shotsSrc).length > 0) {
        copyDir(shotsSrc, shotsDest);
    }

    // Build dossier
    const dossier = await buildDossier(outputDir, {
        text_max_bytes: 163840,
        screenshots: { max: 4, max_bytes: 262144 },
        game_max_files: 993,
        game_max_bytes: 50331648,
        game_path_max_bytes: 1000
    });

    fs.writeFileSync(path.join(outputDir, 'dossier.json'), dossier);
    console.log('Build complete. Dossier written to', path.join(outputDir, 'dossier.json'));
}

run().catch(err => {
    console.error('Build failed:', err);
    process.exit(1);
});
