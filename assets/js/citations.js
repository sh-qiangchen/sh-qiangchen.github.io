(function () {
  const card = document.querySelector('[data-citation-source]');
  if (!card) return;

  const status = card.querySelector('.citation-status');
  const numberFormat = new Intl.NumberFormat('en');
  const dateFormat = new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeZone: 'Asia/Hong_Kong'
  });

  function renderChart(yearly) {
    const counts = new Map(yearly.map(({ year, citations }) => [year, citations]));
    if (!counts.size) return;

    const firstYear = Math.min(...counts.keys());
    const lastYear = Math.max(...counts.keys());
    const startYear = Math.max(firstYear, lastYear - 3);
    const years = Array.from({ length: lastYear - startYear + 1 }, (_, index) => startYear + index);
    const peak = Math.max(...years.map(year => counts.get(year) ?? 0));
    const step = peak <= 10 ? 2 : 10;
    const maximum = Math.max(step, Math.ceil(peak * 1.1 / step) * step);
    const chart = card.querySelector('[data-citation-chart]');
    const [topTick, middleTick] = chart.querySelectorAll('.citation-axis span');
    const yearButtons = chart.querySelector('.citation-years');
    const [detailYear, detailCount] = chart.querySelector('.citation-detail').children;
    const segments = [];
    let segment = [];

    topTick.textContent = numberFormat.format(maximum);
    middleTick.textContent = numberFormat.format(maximum / 2);

    function selectYear(button, year, citations) {
      for (const choice of yearButtons.children) {
        if (!choice.disabled) choice.setAttribute('aria-pressed', String(choice === button));
      }
      detailYear.textContent = year;
      detailCount.textContent = citations === 1 ? '1 citation' : numberFormat.format(citations) + ' citations';
    }

    years.forEach((year, index) => {
      const count = counts.get(year);
      const button = document.createElement('button');
      const label = document.createElement('span');
      button.type = 'button';
      button.className = 'citation-year';
      label.textContent = '’' + String(year).slice(-2);
      button.append(label);
      yearButtons.append(button);

      if (count === undefined) {
        button.disabled = true;
        button.setAttribute('aria-label', year + ': no citation data');
        if (segment.length) segments.push(segment);
        segment = [];
        return;
      }

      const percent = count / maximum * 100;
      segment.push([(index + 0.5) / years.length * 100, 100 - percent]);
      button.style.setProperty('--citation-level', percent + '%');
      button.setAttribute('aria-label', year + ': ' + numberFormat.format(count) + (count === 1 ? ' citation' : ' citations'));
      button.title = button.getAttribute('aria-label');
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => selectYear(button, year, count));
      if (year === lastYear) selectYear(button, year, count);
    });
    if (segment.length) segments.push(segment);

    const lines = segments.map(points => 'M' + points.map(point => point.join(' ')).join(' L'));
    const areas = segments.map((points, index) => lines[index] + ' L' + points[points.length - 1][0] + ' 100 H' + points[0][0] + ' Z');
    chart.querySelector('.citation-trail-line').setAttribute('d', lines.join(' '));
    chart.querySelector('.citation-trail-area').setAttribute('d', areas.join(' '));
    chart.hidden = false;
  }

  async function loadCitations() {
    const response = await fetch(card.dataset.citationSource);
    if (!response.ok) throw new Error('Citation data is unavailable.');
    const { total, yearly, updatedAt } = await response.json();
    const updated = new Date(updatedAt);
    if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(yearly) ||
        !yearly.every(entry => entry && Number.isInteger(entry.year) && entry.year >= 1900 &&
          entry.year <= 9999 && Number.isSafeInteger(entry.citations) && entry.citations >= 0) ||
        typeof updatedAt !== 'string' || !Number.isFinite(updated.getTime())) {
      throw new Error('Citation data is invalid.');
    }

    card.querySelector('[data-citation-total]').textContent = numberFormat.format(total);
    const timestamp = card.querySelector('.citation-updated time');
    timestamp.dateTime = updated.toISOString();
    timestamp.textContent = dateFormat.format(updated);
    renderChart(yearly);
    timestamp.parentElement.hidden = false;
    card.querySelector('[data-citation-content]').hidden = false;
    status.hidden = true;
  }

  loadCitations().catch(() => {
    status.hidden = false;
  });
})();
