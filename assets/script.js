(() => {
  const menuBtn = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');

  const closeMenu = () => {
    if (!menuBtn || !nav) return;
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Ouvrir le menu');
  };

  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeMenu();
    });
  }

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Source unique des tarifs et règles commerciales : site + cockpit MADYCLEAR.
  const loadOfficialPricing = async () => {
    try {
      const response = await fetch('/assets/madyclear-pricing.json?v=2026-09-20-commercial-v4', {cache: 'no-store'});
      if (!response.ok) throw new Error(`pricing_http_${response.status}`);
      const config = await response.json();
      const textile = config && config.textile;
      if (!textile || !Array.isArray(textile.items)) throw new Error('pricing_invalid');

      window.MADYCLEAR_PRICING = config;
      document.documentElement.dataset.pricingVersion = String(config.version || '');

      const canape2Price = Number(textile.items.find((item) => item.id === 'canape2')?.price || 160);
      document.querySelectorAll('[data-canape2-price]').forEach((node) => {
        node.textContent = `${canape2Price} €`;
      });

      const notes = Array.from(document.querySelectorAll('#tarifs .price-notes'));
      const packNote = notes.find((node) => /Composez votre pack/i.test(node.querySelector('strong')?.textContent || ''));
      if (packNote && config.packs) {
        const span = packNote.querySelector('span');
        if (span) span.textContent = `${config.packs.description || ''} ${config.packs.label || ''}`.trim();
      }


      if (config.forfaits) {
        const forfaitPrice = Number(config.forfaits.starting_price_monthly || 130);
        document.querySelectorAll('[data-forfait-price]').forEach((node) => {
          node.textContent = `${forfaitPrice} €`;
        });
        const heroForfait = document.querySelector('.snapshot-item.forfait strong');
        if (heroForfait) heroForfait.textContent = `dès ${forfaitPrice} €/mois`;
        document.querySelectorAll('[data-forfait-frequency]').forEach((node) => {
          node.textContent = config.forfaits.frequency || '2 passages par mois selon la formule';
        });
        const conditions = document.querySelector('[data-forfait-conditions]');
        if (conditions && config.forfaits.conditions) conditions.textContent = config.forfaits.conditions;
      }

    } catch (error) {
      // Le HTML contient volontairement les mêmes valeurs en secours : aucune page ne casse si le JSON est indisponible.
      console.warn('MADYCLEAR pricing fallback actif', error);
    }
  };

  loadOfficialPricing();

  document.querySelectorAll('[data-select-service]').forEach((link) => {
    link.addEventListener('click', () => {
      const select = document.querySelector('#quote-form select[name="service"]');
      if (!select) return;
      const requested = String(link.dataset.selectService || '').trim();
      const option = Array.from(select.options).find((item) => item.value === requested || item.textContent.trim() === requested);
      if (option) {
        select.value = option.value || option.textContent.trim();
        select.classList.add('field-highlight');
        window.setTimeout(() => {
          select.focus({preventScroll: true});
          select.classList.remove('field-highlight');
        }, 450);
      }
    });
  });

  const form = document.getElementById('quote-form');
  let sending = false;
  let completed = false;

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (sending || completed || !form.reportValidity()) return;

      const data = new FormData(form);
      const nom = String(data.get('nom') || '').trim();
      const telephone = String(data.get('telephone') || '').trim();
      const email = String(data.get('email') || '').trim();
      const commune = String(data.get('commune') || '').trim();
      const service = String(data.get('service') || '').trim();
      const details = String(data.get('details') || '').trim();
      const website = String(data.get('website') || '').trim();
      const button = form.querySelector('button[type="submit"]');
      const status = document.getElementById('quote-status');

      const contactURL = 'https://wa.me/596696017007';
      const makeWhatsAppLink = (label, message) => {
        const link = document.createElement('a');
        link.href = contactURL + '?text=' + encodeURIComponent(message);
        link.textContent = label;
        return link;
      };

      sending = true;
      button.disabled = true;
      button.textContent = 'Envoi en cours…';
      if (status) status.textContent = 'Votre demande est en cours d’envoi.';

      try {
        const {sendFormEmail} = await import('/assets/form-email.mjs?v=capture-20261022');
        const result = await sendFormEmail({
          first_name: nom, phone: telephone, email, commune,
          summary: details ? `${service} — ${details}` : service,
          source_channel: 'site_web_textile', website
        });
        completed = true;
        if (status) {
          status.textContent = `Demande enregistrée. Référence : ${result.reference}. `;
          status.append(makeWhatsAppLink('Ajouter mes photos sur WhatsApp', `Bonjour MADYCLEAR, voici les photos pour ma demande ${result.reference}.`));
        }
      } catch (error) {
        if (status) {
          status.textContent = error?.message === 'rate'
            ? 'Patientez quelques minutes avant de réessayer, ou '
            : 'Nous n’avons pas pu confirmer l’enregistrement. Pour éviter un doublon, ';
          status.append(makeWhatsAppLink('contactez MADYCLEAR sur WhatsApp', 'Bonjour MADYCLEAR, je souhaite vérifier la réception de ma demande de devis textile.'));
        }
      } finally {
        sending = false;
        button.disabled = completed;
        button.textContent = completed ? 'Demande enregistrée' : 'Demander mon devis textile';
      }
    });
  }
})();