function downloadQuery() {
    const query = document.getElementById('sql_query').value;
    const blob = new Blob([query], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'query.sql';
    link.click();
}

function uploadQuery(input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        document.getElementById('sql_query').value = e.target.result;
    };
    reader.readAsText(file);
}

// Tự động chuyển sang tab kết quả nếu có
document.addEventListener('DOMContentLoaded', function () {
    const inputTab = document.getElementById('input-tab');
    const notificationErrorCount = {{ notifications | selectattr("error") | list | length
}};
const hasGlobalError = {{ error is defined and error | tojson }};
const hasNotificationError = notificationErrorCount > 0;
const hasResults = document.querySelector('[id^="tab-"]');

if (hasGlobalError || hasNotificationError) {
    inputTab.classList.add('tab-error');
    inputTab.setAttribute('title', 'Có lỗi trong truy vấn');
} else if (hasResults) {
    const tabTrigger = new bootstrap.Tab(hasResults);
    tabTrigger.show();
}
  });

function insertSQL(id) {
    const snippet = document.getElementById(id).innerText;
    const textarea = document.getElementById('sql_query');
    textarea.value += (textarea.value ? '\n\n' : '') + snippet;
    bootstrap.Modal.getInstance(document.getElementById('guideModal')).hide();
}