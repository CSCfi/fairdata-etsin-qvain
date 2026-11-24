import qvain from './qvain'
import retriever from './retriever'
import search from './search'

const finnish = {
  changepage: 'Siirryit sivulle: %(page)s',
  dataset: {
    additionalInformation: 'Lisätietoja',
    access_modal: {
      title: 'Hae käyttölupaa',
      terms: 'Aineiston käyttöehdot',
      license: {
        one: 'Lisenssi',
        other: 'Lisenssit',
      },
      accept: 'Hyväksyn aineiston',
      acceptTerms: 'käyttöehdot ja',
      acceptLicense: {
        one: 'lisenssin.',
        other: 'lisenssit.',
      },
      submit: 'Lähetä hakemus',
      loadingFailed: 'Tietojen latauksessa tapahtui virhe',
      application: 'Hakemus',
      createApplication: 'Luo hakemus',
      stateInfo: {
        state: 'Hakemuksen tila',
        submitted: 'Lähetetty',
        modified: 'Muokattu',
      },
      applicationCreated: 'Hakemus luotu %(created)s',
      submittedClosedDueToLicenseChange:
        'Hakemus peruutettiin aineiston lisenssin tai ehtojen muutoksen johdosta.',
      approvedClosedDueToLicenseChange:
        'Aiemmin myönnetty pääsyoikeus dataan peruutettiin aineiston ' +
        'lisenssin tai ehtojen muutoksen johdosta.',
      closedDueToAccessTypeChange:
        'Hakemus peruutettiin aineiston käyttöoikeuksien muutoksen johdosta.',
      closedDueToOrganizationChange:
        'Hakemus peruutettiin käyttöoikeuden myöntävän organisaation vaihtumisen johdosta.',
      comments: {
        title: 'Kommentit',
        comment: 'Kommentti',
        event: 'Tapahtuma',
      },
    },
    access_states: {
      require_login: 'Käyttöluvan hakeminen vaatii sisään kirjautumisen',
      access_unavailable: 'Ei käytettävissä',
      access_denied: 'Hakemus evätty',
      access_granted: 'Käyttölupa myönnetty',
      application_draft: 'Hakemus luonnosvaiheessa',
      application_submitted: 'Odottaa hyväksyntää',
      application_closed: 'Hakemus suljettu',
      application_returned: 'Hakemus tarvitsee muutoksia',
    },
    access_rights_title: {
      none: '',
      open: 'Avoin',
      login: 'Vaatii kirjautumisen Fairdata-palvelussa',
      embargo: 'Embargo',
      permit: 'Vaatii luvan hakemista',
      restricted: 'Saatavuutta rajoitettu',
    },
    access_rights_description: {
      none: '',
      open: 'Kuka tahansa voi ladata datan.',
      login: 'Käyttäjän pitää olla sisään kirjautunut ladatakseen datan.',
      embargo: 'Datan voi ladata vasta, kun embargo-pvm on ohitettu.',
      permit:
        'Datan voi ladata ainoastaan hakemalla erillisen luvan lataamista varten. Luvan hakeminen vaatii kirjautumisen.',
      restricted: 'Data ei ladattavissa.',
      custom: 'Kuvaus: ',
    },
    application_instructions: 'Ohjeet luvan pyytämiseen',
    data_access_terms: 'Aineiston käyttöehdot',
    restriction_grounds: 'Rajoituksen peruste: ',
    access_permission: 'Hae käyttölupaa',
    access_locked: 'Rajattu käyttöoikeus',
    access_open: 'Avoin',
    access_rights: 'Saatavuus',
    catalog_publisher: 'Katalogin julkaisija',
    data_service: 'Datapalvelu',
    data_services: 'Datapalvelut',
    citation: {
      sidebar: 'Sitaatti / Lähdeviite',
      buttonTitle: 'Kopioi Sitaatti/Lähdeviite',
      title: 'Viittaa aineistoon',
      titleShort: 'Viittaa',
      recommended: 'Suositeltu',
      copyButton: 'Kopioi',
      copyButtonTooltip: 'Kopioi leikepöydälle',
      copyButtonTooltipSuccess: 'Viittaus kopioitu leikepöydälle',
      warning:
        'Automaattisesti luotujen viitteiden tiedoissa voi esiintyä virheitä. Tarkista aina viitteen tiedot.',
    },
    citationNoDateIssued: 'Julkaisupäivämäärää ei määritelty',
    contact: {
      contact: 'Ota yhteyttä',
      email: {
        error: { required: 'Sähköposti vaaditaan!', invalid: 'Virhe sähköpostissa' },
        name: 'Sähköposti',
        placeholder: 'Anna sähköposti',
      },
      error: 'Virhe viestin lähetyksessä!',
      errorInternal: 'Palvelinvirhe! Ota yhteyttä tukeen',
      message: {
        error: {
          required: 'Viesti vaaditaan!',
          max: 'Viestin maksimi pituus on 1000 merkkiä',
        },
        name: 'Viesti',
        placeholder: 'Syötä viesti',
      },
      recipient: {
        error: { required: 'Vastaanottaja vaaditaan!' },
        placeholder: 'Valitse vastaanottaja',
        name: 'Vastaanottaja',
      },
      send: 'Lähetä viesti',
      subject: {
        error: { required: 'Aihe vaaditaan!' },
        name: 'Aihe',
        placeholder: 'Anna aihe',
      },
      success: 'Viestin lähettäminen onnistui!',
    },
    contributor: {
      other: 'Muut tekijät',
      one: 'Muu tekijä',
    },
    copy: 'Kopioi',
    copyToClipboard: 'Kopioi leikepöydälle',
    copyToClipboardSuccess: 'Tunniste kopioitu leikepöydälle',
    creator: {
      other: 'Tekijät',
      one: 'Tekijä',
    },
    curator: 'Kuraattori',
    data_location: 'Mene haravoituun sijaintiin',
    datasetAsFile: {
      open: 'Lataa aineiston metatiedot',
      infoLabel: 'Formaatin tiedot',
      infoText:
        'Validoimaton Datacite: Aineisto näytetään Datacite -formaatissa, mutta ilman pakollisten kenttien validointia. Aineisto ei sellaisenaan välttämättä täytä Dataciten vaatimuksia.',
      datacite: 'Datacite tietomallissa (XML)',
      fairdata_datacite: 'Ei validoituna Datacite tietomallissa (XML)',
      json: 'Metax tietomallissa (JSON)',
      ro_crate: 'RO-Crate (JSON-LD)',
    },
    draftInfo: {
      draft: 'Tämä aineisto on luonnos ja näkyy ainoastaan aineiston luojalle.',
      changes:
        'Tämä on esikatselu julkaisemattomista muutoksista aineistoon ja näkyy ainoastaan aineiston luojalle.',
    },
    draftIdentifierInfo: 'Tunniste luodaan aineiston julkaisun yhteydessä.',
    dl: {
      root: 'juuri',
      breadcrumbs: 'Leivänmurut',
      category: 'Kategoria',
      dirContent: 'Kansion sisältö',
      download: 'Lataa',
      downloadFailed: 'Lataus epäonnistui',
      downloadAll: 'Lataa kaikki',
      downloadDisabledForDraft: 'Lataus ei käytössä luonnoksille',
      downloading: 'Ladataan...',
      source: 'Ulkoinen lähdesivu',
      commonSource: 'Avaa alkuperäinen lähde',
      fileAmount: '%(amount)s objektia',
      close_modal: 'Sulje info',
      customMetadata: 'Metatiedot',
      info_header: 'Tiedoston muut tiedot',
      loading: 'Ladataan kansiota',
      loaded: 'Kansio latautunut',
      errors: {
        serviceUnavailable:
          'Latauspalvelu ei ole juuri nyt käytettävissä. Jos virhetilanne jatkuu, löydät tarkemmat tiedot <a href="https://www.fairdata.fi/huoltokatko/">huoltokatko</a>-sivultamme.',
        idaUnavailable:
          'Tiedostojen lataus on väliaikaisesti pois käytöstä huoltokatkon takia. Lisätietoa huoltokatkoista: <a href="https://www.fairdata.fi/huoltokatko/">https://www.fairdata.fi/huoltokatko/</a>',
        unknownError:
          'Latauspalvelun käytössä tapahtui virhe. Jos virhetilanne jatkuu, löydät tarkemmat tiedot <a href="https://www.fairdata.fi/huoltokatko/">huoltokatko</a>-sivultamme.',
        datasetDownloadNotAvailable: 'Tämän aineiston lataaminen ei ole saatavilla.',
        tooManyRequests: 'Liian monta pyyntöä. Yritä hetken kuluttua uudelleen.',
      },
      manualDownload: {
        title: 'Latausvaihtoehdot',
        ariaLabel: 'Näytä latausvaihtoehdot',
        description: `Etsimen lataukset voi käynnistää myös seuraavin komennoin.
        Huomioi että komennot ovat <em>kertakäyttöisiä</em> koska jokainen lataus tulee todentaa erikseen.
        Komennot ovat voimassa 72 tuntia.`,
        shareV3: `Aineistoon on myönnetty pääsy seuraavilla tunnuksilla:`,
        descriptionV3: `Lataukset voi käynnistää seuraavin komennoin.
        Lisätietoja löytyy
        `,
        guideLinkV3: `Aineiston latausoppaasta`,
        error: 'Latauksen valtuuttamisessa tapahtui virhe.',
        copyButton: 'Kopioi',
        copyButtonTooltip: 'Kopioi leikepöydälle',
        copyButtonTooltipSuccess: 'Kopioitu leikepöydälle',
        fields: {
          access_id: 'ID',
          access_token: 'Token',
          expires: 'Vanhenee',
          download_url: 'Lataus-URL',
          curl: 'cURL',
          wget: 'Wget',
          rclone_copy: 'Rclone copy',
          rclone_ls: 'Rclone ls',
          rclone_mount: 'Rclone mount',
          windows_mount: 'Windows mount',
          linux_mount: 'Linux mount',
          macos_mount: 'macOS mount',
        },
      },
      packages: {
        createForAll: 'Lataa kaikki',
        create: 'Lataa',
        pending: 'Luodaan',
        pendingTooltip:
          'Latauspakettia luodaan. Kun painike muuttuu vihreäksi, lataus voidaan aloittaa.',
        loading: 'Ladataan',
        tooLarge: 'Lataus ei mahdollista latauksen suuren koon vuoksi.',
        modal: {
          generate: {
            header: 'Luo latauspaketti?',
            main: `Aloittaaksesi latauksen Etsimen täytyy luoda latauspaketti.
            Jos dataa on paljon, paketin luomisessa voi kestää minuutteja tai tunteja.
            Kun lataus voidaan aloittaa, lataa-painike muuttuu vihreäksi.`,
            additional: 'Latauspaketin luonti ei keskeydy, vaikka poistuisit Etsimestä.',
          },
          pending: {
            header: 'Latauspaketin luonti käynnissä',
            main: `Etsin luo parhaillaan latauspakettia.
              Jos dataa on paljon, paketin luomisessa voi kestää minuutteja tai tunteja.
              Kun lataus voidaan aloittaa, lataa-painike muuttuu vihreäksi.`,
          },
          success: {
            header: 'Latauspaketti luotu',
            main: 'Paketti on nyt valmis ladattavaksi.',
          },
          additionalEmail:
            'Jos haluat että sinulle ilmoitetaan kun lataus on mahdollista aloittaa, ilmoitathan sähköpostisi.',
          emailPlaceholder: 'Sähköposti',
          buttons: {
            ok: 'Luo latauspaketti',
            cancel: 'Peruuta',
            close: 'Sulje',
            submitEmail: 'Tilaa ilmoitus',
          },
        },
      },
      objectCount: {
        one: '1 objekti',
        other: '%(count)s objektia',
      },
      fileCount: {
        one: '1 tiedosto',
        other: '%(count)s tiedostoa',
      },
      file_types: {
        both: 'tiedostot ja kansiot',
        directory: 'Kansio',
        file: 'tiedosto',
      },
      files: 'Tiedostot',
      info: 'Tietoja',
      info_about: 'aineistosta: %(file)s',
      infoHeaders: {
        file: 'Tiedoston tiedot',
        directory: 'Kansion tiedot',
        external: 'Lähteen tiedot',
      },
      infoModalButton: {
        directory: {
          general: 'Kansion %(name)s tiedot',
          custom: 'Kansion %(name)s tiedot ja metatiedot',
        },
        file: {
          general: 'Tiedoston %(name)s tiedot',
          custom: 'Tiedoston %(name)s tiedot ja metatiedot',
        },
        external: 'Lähteen tiedot',
      },
      item: 'aineisto %(item)s',
      name: 'Nimi',
      size: 'Koko',
      remote: 'Ulkoinen lähde',
      checksum: 'Checksum (%(insertable)s)',
      id: 'ID',
      accessUrl: 'Lähdesivu',
      downloadUrl: 'Latauslinkki',
      title: 'Otsikko',
      type: 'Tyyppi',
      go_to_original: 'Siirry sivulle',
      sliced: 'Joitain tiedostoja ei näytetä tässä näkymässä tiedostojen suuren lukumäärän vuoksi',
      cumulativeDatasetLabel: 'Aineisto on kasvava',
      cumulativeDatasetTooltip: {
        header: 'Kasvava aineisto',
        info: 'Tämä on karttuva aineisto, johon mahdollisesti vielä lisätään tiedostoja. Huomio tämä kun käytät aineistoa tai viittaat siihen (esim. ajallinen kattavuus hyvä mainita). Aineistosta ei kuitenkaan voi poistaa tai muuttaa olemassa olevia tiedostoja.',
      },
    },
    embargo_date: 'Embargo voimassa',
    embargoDateExpired: 'Embargo päättynyt',
    events_idn: {
      deleted_versions: {
        title: 'Poistetut Versiot',
        date: 'Poistumispäivämäärä',
        version: 'Versio',
        link_to_dataset: 'Linkki aineistoon',
      },
      events: {
        title: 'Tapahtumat',
        event: 'Tapahtuman tyyppi',
        who: 'Kuka',
        when: 'Milloin',
        where: 'Missä',
        event_title: 'Otsikko',
        description: 'Otsikko ja kuvaus',
        outcome_description: 'Näytä lopputuloksen kuvaus',
        deletionTitle: 'Aineiston poistaminen',
        deletionEvent: 'Poistettu',
        deletionOfDatasetVersion: 'Poistettu aineistoversio: ',
        deletionIdentifier: 'Poistetun aineiston tunniste: ',
        subheads: {
          userEnteredEvents: 'Käyttäjän lisäämät tapahtumat',
          serviceGeneratedEvents: 'Palvelun luomat tapahtumat',
        },
      },
      preservationEvent: {
        useCopy: {
          title: 'Aineistosta viety kopio pitkäaikaissäilytykseen',
          descriptionDate: 'Kopio luotu: %(date)s.',
          descriptionLink: 'Siirry pitkäaikaissäilytyksessä olevaan versioon tästä.',
        },
        preservedCopy: {
          title: 'Viety pitkäaikaissäilytykseen',
          descriptionDate: 'Luotu: %(date)s.',
          descriptionLink: 'Käyttökopioon pääset tästä.',
        },
      },
      embargo: {
        title: 'Embargo',
        event: 'Päättynyt',
      },
      deprecations: {
        event: 'Vanhentunut (deprekoitunut)',
        title: 'Data poistettu',
        description: 'Alkuperäinen data poistettu Fairdata IDAsta',
      },
      other_idn: 'Muut tunnisteet',
      origin_identifier: 'Alkuperäisen aineiston tunniste',
      relations: {
        title: 'Relaatiot',
        type: 'Tyyppi',
        name: 'Otsikko ja kuvaus',
        description: 'Näytä kuvaus',
        idn: 'Tunniste',
      },
      versions: {
        title: 'Versiot',
        type: 'Tyyppi',
        number: 'Numero',
        name: 'Otsikko',
        idn: 'Tunniste',
        types: {
          older: 'Vanhempi',
          latest: 'Viimeisin',
          newer: 'Uudempi',
        },
      },
    },
    map: {
      geographic_name: 'Maantieteellinen nimi',
      full_address: 'Kokonainen osoite',
      alt: 'Korkeus (m)',
    },
    description: 'Kuvaus',
    doi: 'DOI',
    field_of_science: 'Tieteenala',
    file_types: 'Datan tyyppi',
    funder: 'Rahoittaja',
    goBack: 'Palaa takaisin',
    identifier: 'Tunniste',
    catalog_alt_text: '%(title)s logo, linkki vie katalogin julkaisijan verkkosivuille',
    infrastructure: 'Infrastruktuuri',
    issued: 'Julkaisupäivämäärä: %(date)s',
    metadata: 'Aineiston metatiedot',
    metrics: {
      title: 'Tilastot',
      toolTip: `Katsomiskerrat ja lataukset tallennetaan niiden tapahtuessa.<br>
        Etsimeen tieto päivittyy kunkin aineiston osalta kerran päivässä.<br>
        <a target="_blank" href="https://www.fairdata.fi/aineistojen-katselu-ja-latausmaarat/">Lisätietoa</a>`,
      tooltipLabel: 'Lisätietoa tilastoinnista.',
      totalViews: 'Katsottu (yhteensä)',
      totalDownloads: 'Ladattu (yhteensä)',
    },
    modified: 'Aineiston muokkauspäivämäärä: %(date)s',
    harvested: 'Haravoitu',
    cumulative: 'Kumulatiivinen',
    keywords: 'Avainsanat',
    subjectHeading: 'Asiasanat',
    license: 'Lisenssi',
    otherLicense:
      'Aineiston lisenssiä ei ole selkeästi määritelty. Otathan yhteyttä aineiston omistajaan / oikeuksienhaltijaan saadaksesi lisätietoa.',
    loading: 'Ladataan aineistoa',
    go_to_original: 'Siirry alkuperäiseen',
    permanent_link: 'Pysyvä linkki tälle sivulle',
    project: {
      project_area: 'Projektit ja rahoitus',
      project_title: 'Projekti',
      name: 'Projektin nimi',
      identifier: 'Projektin tunniste',
      sourceOrg: 'Osallistuvat organisaatiot',
      funding: 'Rahoitus',
      has_funder_identifier: 'Rahoituksen tunniste',
      funder: 'Rahoittajaorganisaatio',
      funder_plural: 'Rahoittajaorganisaatiot',
      funder_type: 'Rahoitustyyppi',
      homepage: 'Projektin kotisivut',
      homepageUrl: 'Linkki',
      homepageDescr: 'Kuvaus',
    },
    publisher: 'Julkaisija',
    rights_holder: 'Oikeuksienhaltija',
    spatial_coverage: 'Maantieteellinen kattavuus',
    temporal_coverage: 'Ajallinen kattavuus',
    tags: 'Aineiston tägit',
    version: { number: 'Versio %(number)s', old: '(Vanha)', label: 'Aineiston version valinta' },
    agent: {
      contributor_role: 'Rooli',
      contributor_type: 'Tyyppi',
      member_of: 'Jäsen',
      parent: 'Jäsen',
      homepage: 'Kotisivu',
    },
    language: 'Kieli',
    fairdataPas: 'Fairdata PAS',
    storedInPas: 'Tämä aineisto on pitkäaikaissäilytyksessä.',
    pasDatasetVersionExists: 'Aineisto on myös pitkäaikaissäilytyksessä: ',
    originalDatasetVersionExists: 'Aineistosta on olemassa käyttökopio: ',
    linkToPasDataset: 'Siirry pitkäaikaissäilytyksessä olevaan versioon tästä',
    linkToOriginalDataset: 'Käyttökopioon pääset tästä',
    enteringPas: 'Menemässä PAS:iin',
    dataInPasDatasetsCanNotBeDownloaded: 'PAS-aineistojen dataa ei voida ladata',
    validationMessages: {
      email: {
        string: 'Sähköpostin pitää olla arvoltaan merkkijono.',
        max: 'Sähköpostiosoite on liian pitkä.',
        email: 'Lisää validi sähköpostiosoite.',
      },
    },
  },
  error: {
    cscLoginRequired: 'Tämä sivu vaatii kirjautumisen CSC-tunnuksella.',
    notFound: 'Hups! Sivua ei löytynyt.',
    notLoaded:
      'Olemme pahoillamme, nyt sattui häiriötilanne. Ole hyvä ja yritä hetken päästä uudelleen.',
    invalidIdentifier: 'Epäkelpo tunniste',
    undefined: 'Hups! Tapahtui virhe.',
    details: {
      showDetails: 'Näytä tiedot',
      hideDetails: 'Piilota tiedot',
    },
  },
  general: {
    showMore: 'Näytä lisää',
    showLess: 'Näytä vähemmän',
    description: 'Kuvaus',
    notice: {
      SRhide: 'piilota ilmoitus',
    },
    state: {
      changedLang: 'Kieli vaihdettu kieleen: %(lang)s',
      inactiveLogout: 'Istunto aikakatkaistu. Sinut kirjattiin ulos.',
    },
    qvainPageTitle: 'Qvain | Tutkimusaineistojen kuvailutyökalu',
    etsinPageTitles: {
      data: 'Data',
      events: 'Tunnisteet ja tapahtumat',
      maps: 'Kartat',
      dataset: 'Aineisto',
      datasets: 'Aineistot',
      home: 'Koti',
      qvain: 'Qvain',
      error: 'Virhe - Sivua ei löydy',
    },
    language: {
      toggleLabel: 'Vaihda kieltä: %(otherLang)s',
    },
  },
  home: {
    titleV3: 'Etsi aineistoa',
    count: '(yhteensä %(count)s)',
    title: 'Etsi aineistoa',
    title1: 'Mikä Etsin on?',
    title2: 'Miten saan aineistot käyttööni?',
    para1:
      'Etsimen avulla voit etsiä tutkimusaineistoja ja niiden metatietoja Fairdata-palveluista. Kopioimme myös metatietoja muista lähteistä, tällä hetkellä Tietoarkistosta, Kielipankista ja SYKEstä.',
    para2:
      'Julkaistut aineistojen kuvailutiedot ovat kaikille avoimia. Aineiston omistaja päättää, miten ja kuka pääsee käsiksi itse tutkimusaineistoon. Etsin on riippumaton itse aineiston tallennuspaikasta. Aineistoja voi kuvailla <a href="https://qvain.fairdata.fi">Qvain-palvelussa.</a><br><br>Lue lisää Fairdata-palveluista <a href="https://fairdata.fi">Fairdata.fi-sivuilta.</a>',
    key: {
      dataset: 'aineistoa',
      keywords: 'asiasanaa',
      fos: 'tieteenalaa',
      research: 'tutkimusprojektia',
    },
    tooltip: {
      datasets: 'Tarkastele aineistoja hakusivulla',
      keywords: 'Tarkastele asiasanoja hakusivulla',
      fos: 'Tarkastele tieteenaloja hakusivulla',
      research: 'Tarkastele projekteja hakusivulla',
    },
  },
  nav: {
    login: 'Kirjaudu',
    logout: 'Kirjaudu ulos',
    logoutNotice:
      'Kirjauduit ulos onnistuneesti. Sulje selain kirjautuaksesi ulos myös HAKA-palvelusta',
    data: 'Data',
    dataset: 'Aineisto',
    datasets: 'Aineistot',
    events: 'Tunnisteet ja tapahtumat',
    maps: 'Kartat',
    help: 'Ohjeet',
    home: 'Koti',
    organizations: 'Organisaatiot',
    addDataset: 'Lisää/muokkaa aineistoja',
  },
  results: {
    resultsFor: 'Tulokset haulle: ',
    loadingDatasets: 'Ladataan aineistoja',
    count: {
      one: '%(count)s hakutulos',
      other: '%(count)s hakutulosta',
    },
  },
  retriever,
  search,
  slogan: 'Tutkimustenhaku palvelu',
  stc: 'Siirry sivun pääsisältöön',
  stsd: 'Siirry "Julkaise Aineisto"-nappiin',
  tombstone: {
    removedInfo: 'Aineisto on poistettu',
    deprecatedInfo:
      'Aineisto on vanhentunut. Aineiston metatiedot ovat edelleen saatavilla, mutta aineistoon sen julkaisuvaiheessa liitetty data on poistettu.',
    urlToNew: 'Aineistosta on olemassa uudempi, julkaistu versio.',
    urlToOld: 'Aineistosta on olemassa vanhempi, julkaistu versio.',
    urlToRelated:
      'Aineistosta on viittaus toiseen julkaistuun aineistoon viittaustyypillä "%(type)s."',
    urlToOtherIdentifier:
      'Aineistolla on toinen olemassa oleva pysyvä tunniste Fairdata-palvelussa (%(identifier)s).',
    linkTextToNew: 'Saat avattua uuden version tästä.',
    linkTextToRelated: 'Saat avattua viitatun aineiston tästä.',
    linkTextToOtherIdentifier: 'Saat avattua viitatun aineiston tästä.',
    linkTextToOld: 'Saat avattua version tästä.',
  },
  loginError: {
    header: 'Kirjautuminen epäonnistui.',
    missingUserName:
      'Tarkistathan, että sinulla on voimassaoleva CSC-tunnus (Qvaimen käyttö vaatii sen). Jos yritit kirjaututua jollain toisella tunnuksella (esim. Haka), sitä ei todennäköisesti ole liitetty CSC-tunnukseen. Lisäohjeita CSC-tunnuksen rekisteröimiseksi: https://docs.csc.fi/#accounts/how-to-create-new-user-account/',
    missingOrganization:
      'Tunnusta ei ole liitetty mihinkään kotiorganisaatioon. Olethan yhteydessä CSC:n asiakaspalveluun.',
  },
  footer: {
    fairdata: {
      title: 'Fairdata',
      text: 'Fairdata-palvelut järjestää <strong>opetus- ja kulttuuriministeriö</strong> ja toimittaa <strong>CSC – Tieteen tietotekniikan keskus Oy</strong>',
    },
    information: {
      title: 'Tietoa',
      terms: 'Käyttöpolitiikat ja ehdot',
      termsUrl: 'https://www.fairdata.fi/kayttopolitiikat-ja-ehdot/',
      contracts: 'Sopimukset ja tietosuoja',
      contractsUrl: 'https://www.fairdata.fi/sopimukset/',
    },
    accessibility: {
      title: 'Saavutettavuus',
      statement: 'Saavutettavuus',
      statementUrls: {
        fairdata: 'https://www.fairdata.fi/saavutettavuus',
        etsin: 'https://www.fairdata.fi/etsin-saavutettavuus',
        qvain: 'https://www.fairdata.fi/qvain-saavutettavuus',
      },
    },
    contact: {
      title: 'Ota yhteyttä',
    },
    follow: {
      title: 'Seuraa',
      news: 'Uutiset',
      newsUrl: 'https://www.fairdata.fi/ajankohtaista',
    },
  },
  qvain,
}

export default finnish
