(() => {
  const catalog = document.getElementById('project-catalog');
  if (!catalog) return;

  const escape = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

  function renderProject(project) {
    const alt = project.imageAlt ?? `${project.title} rendering`;
    const width = project.imageWidth ?? 1200;
    const height = project.imageHeight ?? 675;
    const captionId = `${escape(project.id)}-image-caption`;
    const captionReference = project.imageCaption ? ` aria-describedby="${captionId}"` : '';
    const caption = project.imageCaption
      ? `<p class="project-detail-note" id="${captionId}">${escape(project.imageCaption)}</p>`
      : '';
    const loading = project.lazyImage ? ' loading="lazy"' : '';
    const specs = project.specs.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('');
    const notes = (project.notes ?? []).map((note) => `<p class="project-detail-note">${escape(note)}</p>`).join('');
    const sheetLabel = project.specificationSheetLabel ?? 'View specification sheet and four model views';
    const sheet = project.specificationSheet
      ? `<p class="project-detail-note"><a href="${escape(project.specificationSheet)}">${escape(sheetLabel)}</a></p>`
      : '';
    const additionalViews = (project.additionalViews ?? []).map(([label, url]) =>
      `<p class="project-detail-note"><a href="${escape(url)}">${escape(label)}</a></p>`
    ).join('');

    return `<article class="catalog-card" id="${escape(project.id)}"><img src="${escape(project.image)}" alt="${escape(alt)}" width="${escape(width)}" height="${escape(height)}"${captionReference}${loading}><div class="catalog-copy"><p class="small-label">${escape(project.category)}</p><h2>${escape(project.title)}</h2><p>${escape(project.description)}</p>${caption}${project.designPage ? `<p class="project-detail-note"><a href="${escape(project.designPage)}">View the diving boat design</a></p>` : ""}<details><summary>Project specifications <span aria-hidden="true">+</span></summary><dl>${specs}</dl>${notes}${sheet}${additionalViews}</details></div></article>`;
  }

  if (Array.isArray(window.AOS_PROJECTS) && window.AOS_PROJECTS.length) {
    catalog.innerHTML = window.AOS_PROJECTS.map(renderProject).join('');
  }

  function openLinkedProject() {
    let projectId;
    try {
      projectId = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    const card = document.getElementById(projectId);
    if (card?.classList.contains('catalog-card')) {
      card.querySelector('details').open = true;
      requestAnimationFrame(() => card.scrollIntoView({ block: 'start' }));
    }
  }

  addEventListener('hashchange', openLinkedProject);
  openLinkedProject();
})();
