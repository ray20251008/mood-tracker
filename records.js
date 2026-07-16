document.addEventListener('DOMContentLoaded', () => {
    const recordsTableBody = document.getElementById('recordsTableBody');
    const emptyMessage = document.getElementById('emptyMessage');
    const detailModal = document.getElementById('detailModal');
    const modalContent = document.getElementById('modalContent');
    const closeModalBtn = document.getElementById('closeModalBtn');

    // === 資料轉移邏輯：將舊版 emotionRecords 轉移到新版 comprehensiveRecords ===
    const oldRecordsRaw = localStorage.getItem('emotionRecords');
    if (oldRecordsRaw) {
        const oldRecords = JSON.parse(oldRecordsRaw);
        if (oldRecords.length > 0) {
            let currentRecords = JSON.parse(localStorage.getItem('comprehensiveRecords') || '[]');
            
            // 轉換舊格式到新格式
            const migratedRecords = oldRecords.map(old => {
                // 如果舊紀錄有簡單版 ABC (abcItems)，轉成新版格式 (或純文字備註)
                let hasAbc = false;
                let abcData = null;
                if (old.abcItems && old.abcItems.length > 0) {
                    hasAbc = true;
                    // 將舊版簡易 ABC 轉為新版格式
                    const oldAbc = old.abcItems[0]; 
                    abcData = {
                        abcTime: oldAbc.time || '',
                        behaviorCategory: [],
                        antecedentType: '立即',
                        antecedentDesc: oldAbc.a || '',
                        precursorDesc: '',
                        behaviorDesc: oldAbc.b || '',
                        duration: '',
                        intensity: '中度',
                        handlingMethod: [],
                        result: oldAbc.c || '',
                        functionGain: [],
                        functionEscape: []
                    };
                }

                return {
                    id: old.id || Date.now(),
                    serviceTarget: old.serviceTarget || '未填寫',
                    recorder: '系統轉移',
                    date: old.date || '',
                    timeSlot: old.timeSlot || '',
                    location: old.location || '',
                    emotion: old.emotion || '未填寫',
                    observed: old.observed || [],
                    screamCount: old.screamCount || '0',
                    className: old.className || '',
                    morningSit: '-', morningPart: '-', morningInteract: '-',
                    afternoonSit: '-', afternoonPart: '-', afternoonInteract: '-',
                    strategy: old.strategy || [],
                    effect: old.effect || '',
                    todayNote: old.todayNote || '',
                    tomorrowNote: old.tomorrowNote || '',
                    hasAbc: hasAbc,
                    abcData: abcData,
                    timestamp: old.timestamp || new Date().toLocaleString()
                };
            });

            // 合併並儲存
            currentRecords = currentRecords.concat(migratedRecords);
            localStorage.setItem('comprehensiveRecords', JSON.stringify(currentRecords));
            
            // 清空舊紀錄以避免重複轉移
            localStorage.removeItem('emotionRecords');
            console.log('成功轉移 ' + oldRecords.length + ' 筆舊資料！');
        }
    }

    // 優先讀取新版的綜合資料庫，如果沒有則讀取舊版
    let records = JSON.parse(localStorage.getItem('comprehensiveRecords') || '[]');

    const renderTable = () => {
        recordsTableBody.innerHTML = '';
        if (records.length === 0) {
            emptyMessage.style.display = 'block';
            return;
        }
        emptyMessage.style.display = 'none';

        // 依日期排序 (新到舊)
        records.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        records.forEach((record, index) => {
            const tr = document.createElement('tr');
            
            const hasAbcBadge = record.hasAbc ? '<span class="badge">有紀錄</span>' : '<span style="color:#999;">無</span>';

            tr.innerHTML = `
                <td>${record.date} ${record.timeSlot}</td>
                <td>${record.serviceTarget}</td>
                <td>${record.emotion}</td>
                <td>${record.location}</td>
                <td>${hasAbcBadge}</td>
                <td>${record.recorder}</td>
                <td>
                    <button class="btn-small" onclick="viewDetail(${index})" style="background-color: #2b7a78;">查看內容</button>
                    <button class="btn-small btn-danger" onclick="deleteRecord(${index})">刪除</button>
                </td>
            `;
            recordsTableBody.appendChild(tr);
        });
    };

    window.viewDetail = (index) => {
        const record = records[index];
        
        let html = `
            <h4 style="color:var(--primary-color);">一、基本與日常狀況</h4>
            <div class="detail-item"><span class="detail-label">服務對象</span> ${record.serviceTarget}</div>
            <div class="detail-item"><span class="detail-label">記錄者</span> ${record.recorder}</div>
            <div class="detail-item"><span class="detail-label">日期/時段</span> ${record.date} ${record.timeSlot}</div>
            <div class="detail-item"><span class="detail-label">地點</span> ${record.location}</div>
            <div class="detail-item"><span class="detail-label">整體情緒</span> ${record.emotion}</div>
            <div class="detail-item"><span class="detail-label">觀察狀況</span> ${record.observed ? record.observed.join(', ') : '無'}</div>
            <div class="detail-item"><span class="detail-label">大叫次數</span> ${record.screamCount || 0} 次 (課程: ${record.className || '無'})</div>
            
            <h4 style="color:var(--primary-color); margin-top:15px;">二、作業與支持策略</h4>
            <div class="detail-item"><span class="detail-label">上午表現</span> 坐定:${record.morningSit||'-'} / 參與:${record.morningPart||'-'} / 互動:${record.morningInteract||'-'}</div>
            <div class="detail-item"><span class="detail-label">下午表現</span> 坐定:${record.afternoonSit||'-'} / 參與:${record.afternoonPart||'-'} / 互動:${record.afternoonInteract||'-'}</div>
            <div class="detail-item"><span class="detail-label">支持策略</span> ${record.strategy ? record.strategy.join(', ') : '無'}</div>
            <div class="detail-item"><span class="detail-label">策略效果</span> ${record.effect || '無'}</div>
            <div class="detail-item"><span class="detail-label">今天特別紀錄</span> ${record.todayNote || '無'}</div>
            <div class="detail-item"><span class="detail-label">明天注意事項</span> ${record.tomorrowNote || '無'}</div>
        `;

        if (record.hasAbc && record.abcData) {
            const abc = record.abcData;
            html += `
                <div class="abc-section">
                    <h4 style="color:#d9534f; margin-top:0;">三、重大行為 ABC 詳細紀錄</h4>
                    <div class="detail-item"><span class="detail-label">行為問題類別</span> ${abc.behaviorCategory ? abc.behaviorCategory.join(', ') : '無'}</div>
                    <div class="detail-item"><span class="detail-label">發生時間</span> ${abc.abcTime || '無'}</div>
                    <div class="detail-item"><span class="detail-label">前事類別</span> ${abc.antecedentType || '無'}</div>
                    <div class="detail-item"><span class="detail-label">前事描述</span> ${abc.antecedentDesc || '無'}</div>
                    <div class="detail-item"><span class="detail-label">先兆</span> ${abc.precursorDesc || '無'}</div>
                    <div class="detail-item"><span class="detail-label">行為描述</span> ${abc.behaviorDesc || '無'}</div>
                    <div class="detail-item"><span class="detail-label">持續時間/強度</span> ${abc.duration || '無'} / ${abc.intensity || '無'}</div>
                    <div class="detail-item"><span class="detail-label">處理方式</span> ${abc.handlingMethod ? abc.handlingMethod.join(', ') : '無'}</div>
                    <div class="detail-item"><span class="detail-label">結果反應</span> ${abc.result || '無'}</div>
                    <div class="detail-item"><span class="detail-label">功能(獲得)</span> ${abc.functionGain ? abc.functionGain.join(', ') : '無'}</div>
                    <div class="detail-item"><span class="detail-label">功能(逃避)</span> ${abc.functionEscape ? abc.functionEscape.join(', ') : '無'}</div>
                </div>
            `;
        } else {
            html += `
                <div style="margin-top:20px; padding: 15px; background-color: #f9f9f9; text-align:center; color: #888; border-radius: 6px;">
                    今日無重大行為 ABC 紀錄
                </div>
            `;
        }

        modalContent.innerHTML = html;
        detailModal.showModal();
    };

    window.deleteRecord = (index) => {
        if (confirm('確定要刪除這筆綜合紀錄嗎？')) {
            records.splice(index, 1);
            localStorage.setItem('comprehensiveRecords', JSON.stringify(records));
            renderTable();
        }
    };

    closeModalBtn.addEventListener('click', () => {
        detailModal.close();
    });

    document.getElementById('clearAllBtn').addEventListener('click', () => {
        if (confirm('警告：確定要清空所有紀錄嗎？此動作無法復原！')) {
            records = [];
            localStorage.setItem('comprehensiveRecords', JSON.stringify(records));
            renderTable();
        }
    });

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
        if (records.length === 0) {
            alert('目前沒有資料可以匯出！');
            return;
        }

        // CSV Header
        let csvContent = '\uFEFF'; 
        csvContent += "日期,時段,服務對象,記錄者,地點,整體情緒,觀察狀況,大叫次數,支持策略,策略效果,今日特別紀錄,明日注意事項,是否有ABC,ABC發生時間,行為類別,前事類別,前事描述,先兆,行為描述,持續時間,強度,處理方式,結果反應,功能(獲得),功能(逃避)\n";

        records.forEach(r => {
            const escapeQuotes = (str) => {
                if (!str) return '""';
                return '"' + String(str).replace(/"/g, '""').replace(/\n/g, ' ') + '"';
            };

            let row = [
                r.date, r.timeSlot, r.serviceTarget, r.recorder, r.location, r.emotion,
                r.observed ? r.observed.join(';') : '',
                r.screamCount,
                r.strategy ? r.strategy.join(';') : '',
                r.effect, r.todayNote, r.tomorrowNote,
                r.hasAbc ? '是' : '否'
            ];

            if (r.hasAbc && r.abcData) {
                const a = r.abcData;
                row = row.concat([
                    a.abcTime,
                    a.behaviorCategory ? a.behaviorCategory.join(';') : '',
                    a.antecedentType, a.antecedentDesc, a.precursorDesc,
                    a.behaviorDesc, a.duration, a.intensity,
                    a.handlingMethod ? a.handlingMethod.join(';') : '',
                    a.result,
                    a.functionGain ? a.functionGain.join(';') : '',
                    a.functionEscape ? a.functionEscape.join(';') : ''
                ]);
            } else {
                row = row.concat(['','','','','','','','','','','','']);
            }

            csvContent += row.map(escapeQuotes).join(',') + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `綜合情緒行為紀錄_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    renderTable();
});
