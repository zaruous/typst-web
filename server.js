// server.js - Node.js 서버
const express = require('express');
const multer = require('multer');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');

const execAsync = promisify(exec);
const app = express();
const PORT = 3000;

// 임시 파일 저장 설정
const upload = multer({ dest: 'temp/' });

// 정적 파일 제공
app.use(express.static('public'));
app.use(express.json({ limit: '10mb' }));

// temp 디렉토리 생성
if (!fs.existsSync('temp')) {
    fs.mkdirSync('temp');
}

// Typst 렌더링 엔드포인트 (SVG)
app.post('/api/render', async (req, res) => {
    const { content } = req.body;
    
    if (!content) {
        return res.status(400).json({ error: '내용이 없습니다.' });
    }

    const inId = "input";
    const tempId = Date.now() + Math.random().toString(36).substring(7) + "_{0p}";
    const inputPath = path.join('temp', `${inId}.typ`);
    const outputPath = path.join('temp', `${tempId}.svg`);

    try {
        // Typst 파일 작성
        fs.writeFileSync(inputPath, content, 'utf8');

        // typst.exe로 SVG 컴파일
        const typstPath = 'typst.exe'; // 시스템 PATH에 typst가 있다고 가정
        // Windows: 'typst.exe', Linux/Mac: 'typst'
        await execAsync(`${typstPath} compile --format svg "${inputPath}" "${outputPath}" `);

        // outputPath패턴에 맞는 파일목록 찾기
        const files = fs.readdirSync(path.dirname(outputPath));
        const outputFiles = files.filter(file => file.startsWith(path.basename(outputPath).replace('_{0p}.svg', '')));
        // SVG 목록  읽기
        const svgList = outputFiles.map(file => fs.readFileSync(path.join(path.dirname(outputPath), file), 'utf8'));
        //const svg = fs.readFileSync(outputPath, 'utf8');

        const ret = {
            success: true,
            outputFiles: outputFiles,
            svgList: svgList,
        }
        res.json(ret);

        // 임시 파일 삭제
        fs.unlinkSync(inputPath);
        outputFiles.forEach(file => {
            const p = path.join(path.dirname(outputPath), file);
            fs.unlinkSync(p);
        });


        //res.json({ success: true, svg });
    } catch (error) {
        console.error('렌더링 오류:', error);
        
        // 임시 파일 정리
        try {
            //if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
            //if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch (cleanupError) {
            console.error('정리 오류:', cleanupError);
        }

        res.status(500).json({ 
            error: '렌더링 실패', 
            message: error.message,
            stderr: error.stderr 
        });
    }
});

// Typst PDF 생성 엔드포인트
app.post('/api/render-pdf', async (req, res) => {
    const { content, filename } = req.body;
    
    if (!content) {
        return res.status(400).json({ error: '내용이 없습니다.' });
    }

    const tempId = Date.now() + Math.random().toString(36).substring(7);
    const inputPath = path.join('temp', `${tempId}.typ`);
    const outputPath = path.join('temp', `${tempId}.pdf`);

    try {
        // Typst 파일 작성
        fs.writeFileSync(inputPath, content, 'utf8');

        // typst.exe로 PDF 컴파일
        const typstPath = 'typst';
        await execAsync(`${typstPath} compile "${inputPath}" "${outputPath}"`);

        // PDF 읽기
        const pdf = fs.readFileSync(outputPath);

        // 임시 파일 삭제
        fs.unlinkSync(inputPath);
        fs.unlinkSync(outputPath);

        // PDF 다운로드
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename || 'document.pdf'}"`);
        res.send(pdf);
    } catch (error) {
        console.error('PDF 생성 오류:', error);
        
        // 임시 파일 정리
        try {
            if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch (cleanupError) {
            console.error('정리 오류:', cleanupError);
        }

        res.status(500).json({ 
            error: 'PDF 생성 실패', 
            message: error.message,
            stderr: error.stderr 
        });
    }
});

// Typst 설치 확인
app.get('/api/check-typst', async (req, res) => {
    try {
        const { stdout } = await execAsync('typst --version');
        res.json({ installed: true, version: stdout.trim() });
    } catch (error) {
        res.json({ 
            installed: false, 
            error: 'Typst가 설치되지 않았습니다. https://github.com/typst/typst/releases 에서 다운로드하세요.' 
        });
    }
});

// 임시 파일 정리 (1시간마다)
setInterval(() => {
    const now = Date.now();
    fs.readdir('temp', (err, files) => {
        if (err) return;
        
        files.forEach(file => {
            const filePath = path.join('temp', file);
            fs.stat(filePath, (err, stats) => {
                if (err) return;
                
                // 1시간 이상 된 파일 삭제
                if (now - stats.mtimeMs > 3600000) {
                    fs.unlink(filePath, err => {
                        if (err) console.error('파일 삭제 오류:', err);
                    });
                }
            });
        });
    });
}, 3600000);

// Export the app for testing
module.exports = app;

// Only start the server if this file is run directly
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Typst 뷰어 서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
        console.log('\nTypst 설치 확인 중...');
        
        exec('typst --version', (error, stdout) => {
            if (error) {
                console.error('\n⚠️  Typst가 설치되지 않았습니다!');
                console.error('   다음 링크에서 다운로드하세요: https://github.com/typst/typst/releases');
            } else {
                console.log('✓ Typst 버전:', stdout.trim());
            }
        });
    });
}