const fs = require('fs');
const path = require('path');

function replaceInFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    let newContent = content.replace(/Kyra/g, 'Mikasa').replace(/kyra/g, 'mikasa');
    if (content !== newContent) {
        fs.writeFileSync(filePath, newContent, 'utf8');
        console.log(`Updated ${filePath}`);
    }
}

function walkDir(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            if (!['node_modules', '.git', 'dist'].includes(file)) {
                walkDir(fullPath);
            }
        } else {
            if (fullPath.match(/\.(ts|tsx|js|py|html|json|css)$/)) {
                replaceInFile(fullPath);
            }
        }
    }
}

walkDir('.');
