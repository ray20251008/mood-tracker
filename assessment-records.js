document.addEventListener('DOMContentLoaded', () => {
    const tableBody = document.getElementById('recordsTableBody');
    const emptyMessage = document.getElementById('emptyMessage');
    const modal = document.getElementById('detailModal');
    const modalContent = document.getElementById('modalContent');
    const closeModalBtn = document.getElementById('closeModalBtn');

    // 載入並顯示紀錄
    const loadRecords = () => {
        const records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
        
        tableBody.innerHTML = '';
        
        if (records.length === 0) {
            emptyMessage.style.display = 'block';
            return;
        }
        
        emptyMessage.style.display = 'none';
        
        // 倒序排列（最新的在最上面）
        records.sort((a, b) => b.id - a.id).forEach(record => {
            const tr = document.createElement('tr');
            
            let decisionColor = '#333';
            if(record.decision === '正式接案') decisionColor = 'var(--primary-color)';
            else if(record.decision === '結束試讀，不接案') decisionColor = '#d9534f';
            else if(record.decision === '延長評估兩週') decisionColor = '#eea236';

            tr.innerHTML = `
                <td>${record.assessmentDate}</td>
                <td style="font-weight:bold;">${record.serviceTarget}</td>
                <td>${record.trialStartDate}</td>
                <td>${record.assessmentNum || '未指定'}</td>
                <td style="color:${decisionColor}; font-weight:bold;">${record.decision}</td>
                <td>
                    <button class="btn-small view-btn" data-id="${record.id}">詳細</button>
                    <button class="btn-small export-word-btn" style="background-color: #17a2b8;" data-id="${record.id}">Word</button>
                    <button class="btn-small btn-danger delete-btn" data-id="${record.id}">刪除</button>
                </td>
            `;
            tableBody.appendChild(tr);
        });

        // 綁定詳細按鈕事件
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                showDetails(id);
            });
        });

        // 綁定刪除按鈕事件
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                if (confirm('確定要刪除這筆評估紀錄嗎？')) {
                    deleteRecord(id);
                }
            });
        });

        // 綁定匯出 Word 按鈕事件
        document.querySelectorAll('.export-word-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.getAttribute('data-id'));
                const records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
                const record = records.find(r => r.id === id);
                if (record) {
                    exportWord([record], `接案評估表_${record.serviceTarget}_${record.assessmentDate}.doc`);
                }
            });
        });
    };

    // 刪除單筆紀錄
    const deleteRecord = (id) => {
        let records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
        records = records.filter(r => r.id !== id);
        localStorage.setItem('assessmentRecords', JSON.stringify(records));
        loadRecords();
    };

    // 清空所有紀錄
    document.getElementById('clearAllBtn').addEventListener('click', () => {
        if (confirm('⚠️ 警告：您確定要清空「所有」評估紀錄嗎？此動作無法復原！')) {
            localStorage.removeItem('assessmentRecords');
            loadRecords();
        }
    });

    // 關閉 Modal
    closeModalBtn.addEventListener('click', () => {
        modal.close();
    });

    // 顯示詳細資料
    const showDetails = (id) => {
        const records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
        const record = records.find(r => r.id === id);
        if (!record) return;

        // 若為舊版資料 (沒有 selfCare 等詳細欄位)，給予友善提示
        if (!record.selfCare) {
            modalContent.innerHTML = `
                <div class="detail-section">
                    <h4>系統提示</h4>
                    <p style="color:#d9534f;">這是一筆舊版系統儲存的簡易紀錄，因此沒有詳細的評估選項資料。</p>
                </div>
                <div class="detail-section">
                    <h4>基本資料</h4>
                    <div class="detail-item"><span class="detail-label">服務對象：</span><span class="detail-value">${record.serviceTarget}</span></div>
                    <div class="detail-item"><span class="detail-label">試讀開始日期：</span><span class="detail-value">${record.trialStartDate}</span></div>
                    <div class="detail-item"><span class="detail-label">評估日期：</span><span class="detail-value">${record.assessmentDate}</span></div>
                    <div class="detail-item"><span class="detail-label">最終決定：</span><span class="detail-value" style="font-weight:bold;">${record.decision}</span></div>
                </div>
            `;
            modal.showModal();
            return;
        }

        const renderNote = (note) => note ? ` <span style="color:#666;">(${note})</span>` : '';

        // 生成紅線指標
        let redLinesHtml = record.behavior.redLines && record.behavior.redLines.length > 0
            ? `<div style="color:#d9534f; font-weight:bold; margin-top:10px;">🚨 觸及紅線：${record.behavior.redLines.join('、')}</div>`
            : `<div style="color:var(--primary-color); margin-top:10px;">✅ 無觸發紅線指標</div>`;

        // 生成不接案原因
        let rejectReasonsHtml = record.conclusion.rejectReasons && record.conclusion.rejectReasons.length > 0
            ? `<div class="detail-item"><span class="detail-label" style="color:#d9534f">不接案原因：</span><span class="detail-value">${record.conclusion.rejectReasons.join('、')}</span></div>`
            : '';

        modalContent.innerHTML = `
            <div class="detail-section">
                <h4>一、基本資料</h4>
                <div class="detail-item"><span class="detail-label">服務對象：</span><span class="detail-value">${record.serviceTarget}</span></div>
                <div class="detail-item"><span class="detail-label">障礙類別：</span><span class="detail-value">${record.disabilityCategory || '未填寫'}</span></div>
                <div class="detail-item"><span class="detail-label">試讀開始日期：</span><span class="detail-value">${record.trialStartDate}</span></div>
                <div class="detail-item"><span class="detail-label">評估日期：</span><span class="detail-value">${record.assessmentDate}</span></div>
                <div class="detail-item"><span class="detail-label">評估次數：</span><span class="detail-value">${record.assessmentNum || '未填寫'}</span></div>
                <div class="detail-item"><span class="detail-label">用藥情形：</span><span class="detail-value">${record.medication} ${record.medName ? `(${record.medName})` : ''}</span></div>
            </div>

            <div class="detail-section">
                <h4>二、基本生活自理</h4>
                <div class="detail-item"><span class="detail-label">上廁所：</span><span class="detail-value">${record.selfCare.toilet.val || '-'} ${renderNote(record.selfCare.toilet.note)}</span></div>
                <div class="detail-item"><span class="detail-label">刷牙洗手：</span><span class="detail-value">${record.selfCare.teeth.val || '-'} ${renderNote(record.selfCare.teeth.note)}</span></div>
                <div class="detail-item"><span class="detail-label">吃飯：</span><span class="detail-value">${record.selfCare.eat.val || '-'} ${renderNote(record.selfCare.eat.note)}</span></div>
                <div class="detail-item"><span class="detail-label">衣物整理：</span><span class="detail-value">${record.selfCare.clothes.val || '-'} ${renderNote(record.selfCare.clothes.note)}</span></div>
                <div class="detail-item" style="margin-top:10px;"><span class="detail-label">自理小結：</span><span class="detail-value" style="font-weight:bold;">${record.selfCare.summary || '未填寫'}</span></div>
            </div>

            <div class="detail-section">
                <h4>三、情緒行為評估</h4>
                <div class="detail-item"><span class="detail-label">情緒起伏大：</span><span class="detail-value">頻率 [${record.behavior.mood.freq || '-'}] / 影響 [${record.behavior.mood.impact || '-'}] ${renderNote(record.behavior.mood.note)}</span></div>
                <div class="detail-item"><span class="detail-label">無法坐定：</span><span class="detail-value">頻率 [${record.behavior.sit.freq || '-'}] / 影響 [${record.behavior.sit.impact || '-'}] ${renderNote(record.behavior.sit.note)}</span></div>
                <div class="detail-item"><span class="detail-label">躁動一直說話：</span><span class="detail-value">頻率 [${record.behavior.talk.freq || '-'}] / 影響 [${record.behavior.talk.impact || '-'}] ${renderNote(record.behavior.talk.note)}</span></div>
                <div class="detail-item"><span class="detail-label">說不好聽的話：</span><span class="detail-value">頻率 [${record.behavior.swear.freq || '-'}] / 嚴重度 [${record.behavior.swear.impact || '-'}] ${renderNote(record.behavior.swear.note)}</span></div>
                <div class="detail-item"><span class="detail-label">干擾同學：</span><span class="detail-value">頻率 [${record.behavior.disturb.freq || '-'}] / 嚴重度 [${record.behavior.disturb.impact || '-'}] ${renderNote(record.behavior.disturb.note)}</span></div>
                <div class="detail-item" style="color:#d9534f;"><span class="detail-label">攻擊/打人：</span><span class="detail-value">頻率 [${record.behavior.attack.freq || '-'}] / 嚴重度 [${record.behavior.attack.impact || '-'}] ${renderNote(record.behavior.attack.note)}</span></div>
                <div class="detail-item" style="color:#d9534f;"><span class="detail-label">自傷行為：</span><span class="detail-value">頻率 [${record.behavior.selfHarm.freq || '-'}] / 嚴重度 [${record.behavior.selfHarm.impact || '-'}] ${renderNote(record.behavior.selfHarm.note)}</span></div>
                <div class="detail-item" style="margin-top:10px;"><span class="detail-label">兩週趨勢：</span><span class="detail-value" style="font-weight:bold;">${record.behavior.trend || '未填寫'}</span></div>
                ${redLinesHtml}
            </div>

            <div class="detail-section">
                <h4>四、家長合作度評估</h4>
                <div class="detail-item"><span class="detail-label">接聽電話/訊息：</span><span class="detail-value">${record.parent.contact || '-'}</span></div>
                <div class="detail-item"><span class="detail-label">用藥態度：</span><span class="detail-value">${record.parent.med || '-'}</span></div>
                <div class="detail-item"><span class="detail-label">了解所內狀況：</span><span class="detail-value">${record.parent.know || '-'}</span></div>
                <div class="detail-item"><span class="detail-label">配合所內要求：</span><span class="detail-value">${record.parent.coop || '-'}</span></div>
                <div class="detail-item" style="margin-top:10px;"><span class="detail-label">合作整體評估：</span><span class="detail-value" style="font-weight:bold;">${record.parent.overall || '未填寫'}</span></div>
            </div>

            <div class="detail-section">
                <h4>五、現有人力能否承接？</h4>
                <div class="detail-item"><span class="detail-label">教保員人數：</span><span class="detail-value">${record.staffing.staffCount || 0} 人</span></div>
                <div class="detail-item"><span class="detail-label">現有服務對象：</span><span class="detail-value">${record.staffing.clientCount || 0} 人</span></div>
                <div class="detail-item"><span class="detail-label">若接案總人數：</span><span class="detail-value">${record.staffing.totalCount || 0} 人</span></div>
                <div class="detail-item"><span class="detail-label">支持需求強度：</span><span class="detail-value">${record.staffing.supportNeed || '-'}</span></div>
                <div class="detail-item" style="margin-top:10px;"><span class="detail-label">能否安全照顧：</span><span class="detail-value" style="font-weight:bold;">${record.staffing.canHandle || '未填寫'}</span></div>
            </div>

            <div class="detail-section" style="background:#f9f9f9; padding:15px; border-radius:8px;">
                <h4>六、綜合評估結論</h4>
                <div class="detail-item"><span class="detail-label" style="font-size:1.1rem;">最終決定：</span><span class="detail-value" style="font-size:1.1rem; font-weight:bold; color:var(--primary-color);">${record.conclusion.decision}</span></div>
                ${rejectReasonsHtml}
                <div class="detail-item" style="margin-top:10px;"><span class="detail-label">下次評估日期：</span><span class="detail-value">${record.conclusion.nextDate || '無'}</span></div>
                
                <div style="margin-top: 15px;">
                    <strong>補充說明：</strong>
                    <div style="white-space: pre-wrap; background: #fff; border: 1px solid #ddd; padding: 10px; border-radius: 4px; margin-top: 5px;">${record.conclusion.note || '無'}</div>
                </div>
            </div>
            <div style="text-align:right; font-size:0.85rem; color:#999; margin-top:10px;">
                建立時間：${record.timestamp}
            </div>
        `;
        modal.showModal();
    };

    // 初始化載入
    loadRecords();

    // Word 匯出內容生成
    const generateWordContent = (record) => {
        if (!record.selfCare) {
            return `<h3>${record.serviceTarget} - 舊版紀錄無詳細資料</h3><p>日期：${record.assessmentDate}</p><p>決定：${record.decision}</p>`;
        }
        
        const renderNote = (note) => note ? ` (${note})` : '';
        const redLines = record.behavior.redLines && record.behavior.redLines.length > 0
            ? record.behavior.redLines.join('、')
            : '無';
            
        return `
            <h2 style="text-align: center; color: #2b7a78;">瑞翔社區日間作業所 - 接案評估表</h2>
            
            <h3 style="background-color: #f2f2f2; padding: 5px;">一、基本資料</h3>
            <table style="width: 100%; border-collapse: collapse;" border="1">
                <tr><th style="width: 25%; padding: 5px;">服務對象</th><td style="padding: 5px;">${record.serviceTarget}</td><th style="width: 25%; padding: 5px;">障礙類別</th><td style="padding: 5px;">${record.disabilityCategory || '未填寫'}</td></tr>
                <tr><th style="padding: 5px;">試讀開始日期</th><td style="padding: 5px;">${record.trialStartDate}</td><th style="padding: 5px;">評估日期</th><td style="padding: 5px;">${record.assessmentDate}</td></tr>
                <tr><th style="padding: 5px;">評估次數</th><td style="padding: 5px;">${record.assessmentNum || '未填寫'}</td><th style="padding: 5px;">用藥情形</th><td style="padding: 5px;">${record.medication} ${record.medName ? `(${record.medName})` : ''}</td></tr>
            </table>

            <h3 style="background-color: #f2f2f2; padding: 5px;">二、基本生活自理</h3>
            <table style="width: 100%; border-collapse: collapse;" border="1">
                <tr><th style="width: 25%; padding: 5px;">項目</th><th style="padding: 5px;">評估結果</th></tr>
                <tr><td style="padding: 5px;">上廁所</td><td style="padding: 5px;">${record.selfCare.toilet.val || '-'}${renderNote(record.selfCare.toilet.note)}</td></tr>
                <tr><td style="padding: 5px;">刷牙洗手</td><td style="padding: 5px;">${record.selfCare.teeth.val || '-'}${renderNote(record.selfCare.teeth.note)}</td></tr>
                <tr><td style="padding: 5px;">吃飯</td><td style="padding: 5px;">${record.selfCare.eat.val || '-'}${renderNote(record.selfCare.eat.note)}</td></tr>
                <tr><td style="padding: 5px;">衣物整理</td><td style="padding: 5px;">${record.selfCare.clothes.val || '-'}${renderNote(record.selfCare.clothes.note)}</td></tr>
                <tr><th style="padding: 5px;">自理小結</th><td style="padding: 5px; font-weight: bold;">${record.selfCare.summary || '未填寫'}</td></tr>
            </table>

            <h3 style="background-color: #f2f2f2; padding: 5px;">三、情緒行為評估</h3>
            <table style="width: 100%; border-collapse: collapse;" border="1">
                <tr><th style="width: 25%; padding: 5px;">觀察項目</th><th style="padding: 5px;">評估結果 (頻率 / 影響)</th></tr>
                <tr><td style="padding: 5px;">情緒起伏大</td><td style="padding: 5px;">[${record.behavior.mood.freq || '-'}] / [${record.behavior.mood.impact || '-'}]${renderNote(record.behavior.mood.note)}</td></tr>
                <tr><td style="padding: 5px;">無法坐定</td><td style="padding: 5px;">[${record.behavior.sit.freq || '-'}] / [${record.behavior.sit.impact || '-'}]${renderNote(record.behavior.sit.note)}</td></tr>
                <tr><td style="padding: 5px;">躁動一直說話</td><td style="padding: 5px;">[${record.behavior.talk.freq || '-'}] / [${record.behavior.talk.impact || '-'}]${renderNote(record.behavior.talk.note)}</td></tr>
                <tr><td style="padding: 5px;">說不好聽的話</td><td style="padding: 5px;">[${record.behavior.swear.freq || '-'}] / [${record.behavior.swear.impact || '-'}]${renderNote(record.behavior.swear.note)}</td></tr>
                <tr><td style="padding: 5px;">干擾同學</td><td style="padding: 5px;">[${record.behavior.disturb.freq || '-'}] / [${record.behavior.disturb.impact || '-'}]${renderNote(record.behavior.disturb.note)}</td></tr>
                <tr><td style="padding: 5px; color: red;">攻擊/打人</td><td style="padding: 5px;">[${record.behavior.attack.freq || '-'}] / [${record.behavior.attack.impact || '-'}]${renderNote(record.behavior.attack.note)}</td></tr>
                <tr><td style="padding: 5px; color: red;">自傷行為</td><td style="padding: 5px;">[${record.behavior.selfHarm.freq || '-'}] / [${record.behavior.selfHarm.impact || '-'}]${renderNote(record.behavior.selfHarm.note)}</td></tr>
                <tr><th style="padding: 5px;">兩週趨勢</th><td style="padding: 5px; font-weight: bold;">${record.behavior.trend || '未填寫'}</td></tr>
                <tr><th style="padding: 5px; color: red;">紅線指標</th><td style="padding: 5px; color: red;">${redLines}</td></tr>
            </table>

            <h3 style="background-color: #f2f2f2; padding: 5px;">四、家長合作度評估</h3>
            <table style="width: 100%; border-collapse: collapse;" border="1">
                <tr><td style="width: 40%; padding: 5px;">接聽電話/訊息</td><td style="padding: 5px;">${record.parent.contact || '-'}</td></tr>
                <tr><td style="padding: 5px;">用藥態度</td><td style="padding: 5px;">${record.parent.med || '-'}</td></tr>
                <tr><td style="padding: 5px;">了解所內狀況</td><td style="padding: 5px;">${record.parent.know || '-'}</td></tr>
                <tr><td style="padding: 5px;">配合所內要求</td><td style="padding: 5px;">${record.parent.coop || '-'}</td></tr>
                <tr><th style="padding: 5px;">合作整體評估</th><td style="padding: 5px; font-weight: bold;">${record.parent.overall || '未填寫'}</td></tr>
            </table>

            <h3 style="background-color: #f2f2f2; padding: 5px;">五、現有人力能否承接？</h3>
            <table style="width: 100%; border-collapse: collapse;" border="1">
                <tr><th style="width: 25%; padding: 5px;">教保員人數</th><td style="padding: 5px;">${record.staffing.staffCount || 0} 人</td><th style="width: 25%; padding: 5px;">現有服務對象</th><td style="padding: 5px;">${record.staffing.clientCount || 0} 人</td></tr>
                <tr><th style="padding: 5px;">若接案總人數</th><td style="padding: 5px;">${record.staffing.totalCount || 0} 人</td><th style="padding: 5px;">支持需求強度</th><td style="padding: 5px;">${record.staffing.supportNeed || '-'}</td></tr>
                <tr><th style="padding: 5px;">能否安全照顧</th><td colspan="3" style="padding: 5px; font-weight: bold;">${record.staffing.canHandle || '未填寫'}</td></tr>
            </table>

            <h3 style="background-color: #f2f2f2; padding: 5px;">六、綜合評估結論</h3>
            <table style="width: 100%; border-collapse: collapse;" border="1">
                <tr><th style="width: 25%; padding: 5px;">最終決定</th><td style="padding: 5px; font-weight: bold; color: blue;">${record.conclusion.decision}</td></tr>
                <tr><th style="padding: 5px;">不接案原因</th><td style="padding: 5px;">${record.conclusion.rejectReasons && record.conclusion.rejectReasons.length ? record.conclusion.rejectReasons.join('、') : '無'}</td></tr>
                <tr><th style="padding: 5px;">下次評估日期</th><td style="padding: 5px;">${record.conclusion.nextDate || '無'}</td></tr>
                <tr><th style="padding: 5px;">補充說明</th><td style="padding: 5px;">${record.conclusion.note || '無'}</td></tr>
            </table>
            <p style="text-align: right; color: gray; font-size: 12px;">建立時間：${record.timestamp}</p>
        `;
    };

    const exportWord = (records, filename) => {
        let content = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head>
            <meta charset="utf-8">
            <title>接案評估表</title>
            <style>
                body { font-family: '微軟正黑體', 'Noto Sans TC', sans-serif; }
            </style>
        </head>
        <body>
        `;
        
        records.forEach((record, index) => {
            content += generateWordContent(record);
            if (index < records.length - 1) {
                content += "<br clear=all style='mso-special-character:line-break;page-break-before:always'>";
            }
        });
        
        content += `
        </body>
        </html>
        `;
        
        const blob = new Blob(['\ufeff', content], { type: 'application/msword;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // 匯出全部 Word 邏輯
    document.getElementById('exportAllWordBtn')?.addEventListener('click', () => {
        const records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
        if(records.length === 0) {
            alert('目前沒有任何紀錄可以匯出！');
            return;
        }
        // 依照最新在上的順序匯出
        const sortedRecords = records.sort((a, b) => b.id - a.id);
        const today = new Date().toISOString().split('T')[0];
        exportWord(sortedRecords, `所有接案評估表_${today}.doc`);
    });

    // 匯出 CSV 邏輯
    document.getElementById('exportAssessmentBtn')?.addEventListener('click', () => {
        const records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
        if(records.length === 0) {
            alert('目前沒有任何紀錄可以匯出！');
            return;
        }

        // 定義 CSV 標頭
        const headers = ['建立時間', '評估日期', '服務對象姓名', '試讀開始日期', '第幾次評估', '用藥情形', '自理小結', '兩週情緒趨勢', '紅線指標', '家長合作整體評估', '人力安全評估', '最終決定', '不接案原因', '下次評估日期', '補充說明'];
        let csvContent = '\uFEFF'; 
        csvContent += headers.join(',') + '\n';

        records.forEach(r => {
            if (!r.selfCare) return; // 略過舊版無詳細資料的紀錄

            const redLines = r.behavior?.redLines?.length ? r.behavior.redLines.join(';') : '無';
            const rejectReasons = r.conclusion?.rejectReasons?.length ? r.conclusion.rejectReasons.join(';') : '無';
            const medInfo = r.medName ? `${r.medication}(${r.medName})` : r.medication;

            const row = [
                r.timestamp,
                r.assessmentDate,
                r.serviceTarget,
                r.trialStartDate,
                r.assessmentNum,
                medInfo,
                r.selfCare.summary,
                r.behavior.trend,
                redLines,
                r.parent.overall,
                r.staffing.canHandle,
                r.conclusion.decision,
                rejectReasons,
                r.conclusion.nextDate,
                r.conclusion.note
            ].map(value => {
                let v = value === undefined || value === null ? '' : String(value);
                v = v.replace(/"/g, '""');
                return `"${v}"`;
            });

            csvContent += row.join(',') + '\n';
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const today = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `接案評估表紀錄_${today}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    // 列印功能
    window.printModal = (elementId) => {
        const printContent = document.getElementById(elementId).innerHTML;
        const printWindow = window.open('', '_blank', 'width=800,height=900');
        printWindow.document.write('<html><head><title>列印評估紀錄</title>');
        printWindow.document.write('<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet">');
        // 加入與原始網頁相同的 CSS 樣式，並覆蓋某些 Modal 限定樣式
        printWindow.document.write('<style>');
        printWindow.document.write(`
            body { font-family: 'Noto Sans TC', sans-serif; background: white; padding: 30px; color: #333; line-height: 1.6; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
            hr { border: 0; border-top: 1px dashed #ccc; margin: 15px 0; }
            strong { font-weight: 700; }
            h3 { color: #2b7a78; border-bottom: 2px solid #2b7a78; padding-bottom: 10px; margin-bottom: 20px; }
            .detail-section { margin-bottom: 20px; border-bottom: 1px dashed #ccc; padding-bottom: 15px; }
            .detail-section:last-child { border-bottom: none; }
            .detail-section h4 { color: #2b7a78; margin-bottom: 10px; }
            .detail-item { margin-bottom: 8px; }
            .detail-label { font-weight: bold; display: inline-block; width: 120px; vertical-align: top; }
            .detail-value { display: inline-block; width: calc(100% - 130px); }
        `);
        printWindow.document.write('</style></head><body>');
        printWindow.document.write('<h3>接案評估表 - 詳細內容</h3>');
        printWindow.document.write(printContent);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.focus();
        
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 500);
    };
});
