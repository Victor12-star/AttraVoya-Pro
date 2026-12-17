import { useEffect, useState } from 'react';
import Image from 'next/image';
import { MapPinned, ExternalLink, ImageOff } from 'lucide-react';
import { findPhotos } from './world-photos.js';
import styles from './place-visit.module.css';

const places = [
  {
    names: ['Platja del Litoral', 'Platja del Parc del Litoral'],
    lat: 41.4217,
    lon: 2.2337,
    commons: {
      file: 'Platja_del_Parc_del_Litoral,_panoràmica.jpg',
      directory: '0/0c',
      author: 'Isidro Jabato',
      license: 'by-sa/4.0',
    },
  },

  {
    names: ['Platja de Sant Sebastià'],
    lat: 41.37135,
    lon: 2.18926,
    commons: {
      file: 'Platja_de_Sant_Sebastià_(Barcelona).jpg',
      directory: '1/11',
      author: 'Nicholas Gemini',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Platja del Bogatell'],
    lat: 41.39395,
    lon: 2.20667,
    commons: {
      file: 'Platja_del_Bogatell_(Barcelona)_01.JPG',
      directory: 'c/cc',
      author: 'Jordiferrer',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Platja del Fòrum'],
    lat: 41.41675,
    lon: 2.23153,
    commons: {
      file: 'Platja_del_Fòrum.jpg',
      directory: '2/27',
      author: 'Isidro Jabato',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Platja de La Marina'],
    lat: 41.43178,
    lon: 2.24033,
    commons: {
      file: 'Platja_de_la_Marina_-_Badalona.jpg',
      directory: 'b/b9',
      author: 'Joandrés',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Platja Pont del Petroli'],
    lat: 41.44147,
    lon: 2.24679,
    commons: {
      file: 'Platja_del_Pont_del_Petroli.JPG',
      directory: 'c/c3',
      author: 'Isidro Jabato',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Platja dels Pescadors'],
    lat: 41.44797,
    lon: 2.25245,
    commons: {
      file: 'Platja_dels_pescadors_P1480034.JPG',
      directory: 'd/de',
      author: 'Pere López',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ["Platja de La Ricarda Ca l'Arana"],
    lat: 41.29499,
    lon: 2.1222,
    commons: {
      file: 'Platja_de_la_Ricarda.JPG',
      directory: 'd/d8',
      author: 'Isidro Jabato',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Platja de la Morera'],
    lat: 41.46443,
    lon: 2.27705,
    commons: {
      file: 'Platja_de_la_Morera_P1480117.JPG',
      directory: 'b/b1',
      author: 'Pere López',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Platja de Can Camins'],
    lat: 41.28551,
    lon: 2.10105,
    commons: {
      file: 'Platja_de_Can_Camins_-_El_Prat_de_Llobregat_-_20200906_192456.jpg',
      directory: '5/58',
      author: 'Pere López Brosa',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Reserve Bank of Australia Museum'],
    lat: -33.8681,
    lon: 151.21196,
    commons: { file: 'RBA_Building.jpg', directory: '7/76', author: 'Danausi', license: 'PD' },
  },
  {
    names: ['Justice & Police Museum'],
    lat: -33.86208,
    lon: 151.21228,
    commons: {
      file: '(1)Police_Museum_Sydney.jpg',
      directory: 'b/bc',
      author: 'Sardaka',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['The Big Dig Education Centre'],
    lat: -33.86034,
    lon: 151.2071,
    commons: {
      file: 'Big_Dig_Archaeological_Site_02.jpg',
      directory: 'e/ef',
      author: 'Rangasyd',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Susannah Place Museum'],
    lat: -33.86009,
    lon: 151.20743,
    commons: {
      file: 'Susannah_Place.jpg',
      directory: '5/5c',
      author: 'Rangasyd',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Sydney Observatory'],
    lat: -33.85954,
    lon: 151.20467,
    commons: {
      file: '(1)Sydney_Observatory.jpg',
      directory: '6/64',
      author: 'Sardaka',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Powerhouse Museum'],
    lat: -33.87821,
    lon: 151.19956,
    commons: {
      file: 'Powerhouse_Museum,_Sydney,_Australia.jpg',
      directory: 'e/e9',
      author: 'Mike from Vancouver, Canada',
      license: 'by-sa/2.0',
    },
  },
  {
    names: ['Qtopia'],
    lat: -33.87974,
    lon: 151.21721,
    commons: {
      file: 'Qtopia_Sydney_-_Centre_for_Queer_History_&_Culture.jpg',
      directory: '8/86',
      author: 'Raul Reinhardt',
      license: 'zero/1.0',
    },
  },
  {
    names: ['The Rocks Discovery Museum'],
    lat: -33.8589,
    lon: 151.20865,
    commons: {
      file: 'Sydney_The_Rocks_Discovery_Museum_entrance_1.jpg',
      directory: '1/18',
      author: 'Ymblanter',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Hyde Park Barracks'],
    lat: -33.86962,
    lon: 151.2128,
    commons: {
      file: 'HYDE_PARK_BARRACKS_-_SYDNEY.jpg',
      directory: '8/8c',
      author: 'JERRYE & ROY KLOTZ MD',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['The Mint'],
    lat: -33.86894,
    lon: 151.21243,
    commons: {
      file: 'The_Mint_-_Sydney_NSW_(12865639103).jpg',
      directory: '3/3d',
      author: 'sv1ambo',
      license: 'by/2.0',
    },
  },
  {
    names: ['Oniru Private Beach', 'Oniru Beach'],
    lat: 6.42284,
    lon: 3.4422,
    commons: {
      file: 'A_view_of_the_Atlantic_Ocean_from_Oniru_beach_in_Lagos,_Nigeria.jpg',
      directory: '7/76',
      author: 'Ogboinba',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['National Museum', 'Nigerian National Museum'],
    lat: 6.44439,
    lon: 3.40361,
    commons: {
      file: 'National_Museum_Lagos,_Nigeria.jpg',
      directory: '5/58',
      author: 'Beendy234',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['National Museum', 'National Museum of Ghana'],
    lat: 5.56074,
    lon: -0.20641,
    commons: {
      file: 'National_Museum,_Greater_Accra.jpg',
      directory: '4/47',
      author: 'Ronald Dankwah',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Platja de la Barceloneta', 'Barceloneta Beach'],
    lat: 41.37933,
    lon: 2.19297,
    commons: {
      file: 'Beach_Barceloneta.jpg',
      directory: '8/82',
      author: 'Thingstodoinbarcelona',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Platja de Sant Miquel'],
    lat: 41.37552,
    lon: 2.19077,
    commons: {
      file: "021_Platja_de_Sant_Miquel_(Barcelona),_al_fons_l'Estel_ferit,_de_Rebecca_Horn.jpg",
      directory: '0/06',
      author: 'Enric',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Platja del Somorrostro'],
    lat: 41.38343,
    lon: 2.19566,
    commons: {
      file: '001_Platja_del_Somorrostro_(Barcelona).jpg',
      directory: '2/26',
      author: 'Enric',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Labadi Beach', 'La Pleasure Beach'],
    lat: 5.563,
    lon: -0.139,
    commons: {
      file: 'Accra_Labadi_Beach.jpg',
      directory: '1/19',
      author: 'Abdul Rahman Abdul Kudus',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Camps Bay Beach'],
    lat: -33.95091,
    lon: 18.37772,
    commons: {
      file: 'Camps_bay_beach.jpg',
      directory: '3/38',
      author: 'Matamando',
      license: 'by/4.0',
    },
  },
  {
    names: ['Bondi Beach'],
    lat: -33.891,
    lon: 151.277,
    commons: {
      file: 'Bondi_from_above.jpg',
      directory: '7/79',
      author: 'Nick Ang',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Praia de Copacabana', 'Copacabana Beach'],
    lat: -22.971,
    lon: -43.182,
    commons: {
      file: 'Praia_de_Copacabana_-_RJ.jpg',
      directory: 'e/ec',
      author: 'Mayra Pavanello Munerato',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Kwame Nkrumah Mausoleum', 'Kwame Nkrumah Memorial Park'],
    lat: 5.54435,
    lon: -0.20269,
    commons: {
      file: 'Kwame_Nkrumah_Memorial_Park_&_Mausoleum_1.jpg',
      directory: 'a/a3',
      author: 'Amuzujoe',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Australian Museum'],
    lat: -33.87435,
    lon: 151.21326,
    commons: {
      file: '(1)Australian_Museum.jpg',
      directory: '2/21',
      author: 'Sardaka',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Gamla stan'],
    lat: 59.325,
    lon: 18.071,
    commons: {
      file: 'Stockholm_Gamla_Stan.JPG',
      directory: '0/0d',
      author: 'HappyShare',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Storkyrkan'],
    lat: 59.32576,
    lon: 18.07039,
    commons: {
      file: 'Storkyrkan_2025_01.jpg',
      directory: '9/9e',
      author: 'ArildV',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Järnpojke'],
    lat: 59.32551,
    lon: 18.07235,
    commons: {
      file: 'Järnpojke,_little_boy_who_looks_at_the_moon.jpg',
      directory: '9/9e',
      author: 'Pieter Claerhout',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Upplands runinskrifter 53'],
    lat: 59.32473,
    lon: 18.07,
    commons: {
      file: 'Prästgatan_runsten_närbild_mars_2007.JPG',
      directory: '6/64',
      author: 'Mats Halldin',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Olaus Petri'],
    lat: 59.32586,
    lon: 18.07097,
    commons: {
      file: 'Stockholm_statue_Olaus_Petri_01.jpg',
      directory: '6/69',
      author: 'Ad Meskens',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Charles I'],
    lat: 51.50733,
    lon: -0.12765,
    commons: {
      file: 'Equestrian_statue_of_Charles_I,_Charing_Cross,_2026.jpg',
      directory: '2/27',
      author: 'WikiPhotoUpdater',
      license: 'by/4.0',
    },
  },
  {
    names: ['Trafalgar Square'],
    lat: 51.50845,
    lon: -0.12845,
    commons: {
      file: 'Trafalgar-square.jpg',
      directory: '9/93',
      author: 'Evka W',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ["Nelson's Column"],
    lat: 51.50776,
    lon: -0.12793,
    commons: {
      file: "London_-_Nelson's_Column.jpg",
      directory: '0/00',
      author: 'Fred Romero',
      license: 'by/2.0',
    },
  },
  {
    names: ['Admiralty Arch'],
    lat: 51.5068,
    lon: -0.1288,
    commons: {
      file: 'Admiralty_Arch_London.jpg',
      directory: '8/8b',
      author: 'Gerry Lynch',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Point zéro des Routes de France'],
    lat: 48.8534,
    lon: 2.34879,
    commons: {
      file: 'Paris_-_Point_zéro_des_routes_de_France.jpg',
      directory: '8/80',
      author: 'Ladislav Luppa',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Charlemagne et ses leudes'],
    lat: 48.85309,
    lon: 2.34822,
    commons: {
      file: 'Charlemagne_et_ses_Leudes_(1).jpg',
      directory: '3/37',
      author: 'Remi Jouan',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Cathédrale Notre-Dame de Paris', 'Notre-Dame de Paris', 'Notre Dame'],
    lat: 48.853,
    lon: 2.349,
    commons: {
      file: 'Notre-Dame_de_Paris,_facade.jpg',
      directory: '7/7b',
      author: 'Gerda Arendt',
      license: 'zero/1.0',
    },
  },
  {
    names: ['Notre-Dame Forecourt - John Paul II Square'],
    lat: 48.85324,
    lon: 2.3484,
    commons: {
      file: 'Parvis_Notre-Dame.jpg',
      directory: '5/54',
      author: 'MPD01605',
      license: 'by-sa/2.0',
    },
  },
  {
    names: ['Water House'],
    lat: 6.4526,
    lon: 3.39099,
    commons: {
      file: 'Water_House,_Lagos,_Island,_Lagos_Nigeria.jpg',
      directory: '7/79',
      author: 'Beendy234',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Monument in honour of Oshodi Tapa'],
    lat: 6.45487,
    lon: 3.39834,
    commons: {
      file: 'Side_view_of_the_monument_in_honour_of_Oshodi_Tapa.jpg',
      directory: '7/7d',
      author: 'Kelechinaba',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Lighthouse Beach'],
    lat: 6.39425,
    lon: 3.39188,
    commons: {
      file: '2009_LighthouseBeach_shipdeck_Lagos_Nigeria_4203765490.png',
      directory: '8/8b',
      author: 'Jeremy Weate',
      license: 'by/2.0',
    },
  },
  {
    names: ['Skattkammaren'],
    lat: 59.326,
    lon: 18.072,
    commons: {
      file: 'Crown,_sceptre,_orb_&_key_of_the_King_of_Sweden_2014.jpg',
      directory: 'd/d9',
      author: 'Jacob Truedson Demitz for Ristesson',
      license: 'PD',
    },
  },
  {
    names: ['Forum för levande historia'],
    lat: 59.325,
    lon: 18.068,
    commons: {
      file: 'Milon_11,_Stockholm.JPG',
      directory: '2/2e',
      author: 'I99pema',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Postmuseum'],
    lat: 59.323,
    lon: 18.069,
    commons: {
      file: 'Kongl_Post_Huset_2010.jpg',
      directory: '5/58',
      author: 'Holger.Ellgaard',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Bergrummet'],
    lat: 59.326,
    lon: 18.082,
    commons: {
      file: 'Skeppsholmen_bergrummet_2009b.jpg',
      directory: 'c/cd',
      author: 'Holger.Ellgaard',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Stockholm Toy Museum'],
    lat: 59.326,
    lon: 18.082,
    commons: {
      file: 'Doll_collection_at_the_Stockholm_Toy_Museum.jpg',
      directory: '3/3f',
      author: 'Nicaela Phuyu',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Dansmuseet'],
    lat: 59.33,
    lon: 18.065,
    commons: {
      file: 'Sundsvalls_Handelsbank,_Drottninggatan_17,_aug_2020c.jpg',
      directory: 'e/e5',
      author: 'Holger.Ellgaard',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Bellmanhuset'],
    lat: 59.319,
    lon: 18.067,
    commons: {
      file: 'Bellmanhuset.jpg',
      directory: '8/86',
      author: 'Monument',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Arkitektur- och designcentrum'],
    lat: 59.326,
    lon: 18.085,
    commons: {
      file: 'ArkDes_entrance_by_night.jpg',
      directory: 'd/dd',
      author: 'Marco Cappelletti',
      license: 'by/4.0',
    },
  },
  {
    names: ['Almgrens Sidenväveri & Museum'],
    lat: 59.317,
    lon: 18.071,
    commons: {
      file: 'KA_Almgrens_sidenväveri01.jpg',
      directory: '0/01',
      author: 'Esquilo',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Hallwylska palatset'],
    lat: 59.333,
    lon: 18.073,
    commons: {
      file: 'Hallwylska_palatset_fasad,_jan_2020c.jpg',
      directory: 'c/cd',
      author: 'Holger.Ellgaard',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Avicii Experience'],
    lat: 59.333,
    lon: 18.064,
    commons: {
      file: 'Avicii_Experience_-_20250409_-_03.jpg',
      directory: 'a/a8',
      author: 'AleWi',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['H M Konungens Hovstall'],
    lat: 59.333,
    lon: 18.079,
    commons: {
      file: 'Hovstallet,_Stockholm_2008.jpg',
      directory: 'b/bb',
      author: 'Mirej',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Scenkonstmuseet'],
    lat: 59.334,
    lon: 18.077,
    commons: {
      file: 'Kronobageriet_Stockholm_Sibylle_Riddar_20060524.jpg',
      directory: '3/36',
      author: 'FriskoKry',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Östasiatiska museet', 'Museum of Far Eastern Antiquities'],
    lat: 59.327,
    lon: 18.082,
    commons: {
      file: 'Armor,_Japan,_probably_19th_century,_iron,_leather,_silk,_etc._-_Östasiatiska_museet,_Stockholm_-_DSC09243.JPG',
      directory: 'c/ce',
      author: 'Daderot',
      license: 'zero/1.0',
    },
  },
  {
    names: ['Konstakademien', 'Royal Academy of Fine Arts'],
    lat: 59.329,
    lon: 18.065,
    commons: {
      file: 'Konstakademien_Stockholm.jpg',
      directory: 'd/d5',
      author: 'FriskoKry',
      license: 'by-sa/2.5',
    },
  },
  {
    names: ['Judiska muséet', 'Judiska museet', 'Jewish Museum Stockholm'],
    lat: 59.324,
    lon: 18.073,
    commons: {
      file: 'Judiska_museet_in_2020_06.jpg',
      directory: '6/68',
      author: 'Frankie Fouganthin',
      license: 'by-sa/4.0',
    },
  },
  {
    names: ['Stadsmuseet i Stockholm', 'Stockholms stadsmuseum', 'Stockholm City Museum'],
    lat: 59.319,
    lon: 18.072,
    commons: {
      file: 'Stockholms_Stadsmuseum_2009b.jpg',
      directory: 'e/eb',
      author: 'Holger.Ellgaard',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Livrustkammaren', 'The Royal Armoury'],
    lat: 59.326,
    lon: 18.073,
    commons: {
      file: 'Livrustkammaren_carriage.jpg',
      directory: '4/4b',
      author: 'Jari Sjölund',
      license: 'by-sa/2.0',
    },
  },
  {
    names: ['Moderna museet', 'Moderna Museet Stockholm'],
    lat: 59.326,
    lon: 18.084,
    commons: {
      file: 'Entrance_Moderna_Museet_Stockholm.jpg',
      directory: '6/6c',
      author: 'Moderna Museet / Åsa Lundén',
      license: 'by-sa/3.0',
    },
  },
  {
    names: ['Vasamuseet', 'Vasa Museum'],
    lat: 59.328,
    lon: 18.091,
    photo: 'photo-1675068176926-b488fdbb9278',
    visit: 'https://www.vasamuseet.se/en/visit/hours-and-admission',
  },
  {
    names: [
      'Kungliga slottet',
      'Stockholms slott',
      'Royal Palace of Stockholm',
      'The Royal Palace',
    ],
    lat: 59.327,
    lon: 18.071,
    photo: 'photo-1795000070456-03d3cc641fe0',
  },
  {
    names: ['Nobel Prize Museum', 'Nobelmuseet', 'Nobelprismuseet'],
    lat: 59.325,
    lon: 18.071,
    photo: 'photo-1795001856766-765e67d04eb3',
    visit: 'https://www.nobelprizemuseum.se/en/plan-your-visit/',
  },
  {
    names: ['Tyska kyrkan', 'German Church', 'St. Gertrud’s Church'],
    lat: 59.324,
    lon: 18.072,
    photo: 'photo-1777405972224-6d832ea87cf4',
  },
  {
    names: ['Stockholms stadshus', 'Stadshuset', 'Stockholm City Hall'],
    lat: 59.327,
    lon: 18.054,
    photo: 'photo-1752906038204-5030008d5db0',
  },
  { names: ['Stortorget'], lat: 59.325, lon: 18.071, photo: 'photo-1795001856833-b1c36a4b4504' },
  {
    names: ['Fotografiska', 'Fotografiska Stockholm'],
    lat: 59.318,
    lon: 18.085,
    photo: 'photo-1569511156458-a0587971585e',
  },
  {
    names: ['Kungsträdgården'],
    lat: 59.331,
    lon: 18.072,
    photo: 'photo-1765057968893-93172a1f7002',
  },
  {
    names: ['Riddarholmskyrkan', 'Riddarholmen Church'],
    lat: 59.325,
    lon: 18.065,
    photo: 'photo-1509356843151-3e7d96241e11',
  },
  { names: ['Skansen'], lat: 59.326, lon: 18.104, photo: 'photo-1686227828528-8fdfa5d45870' },
  {
    names: ['The British Museum', 'British Museum'],
    lat: 51.519,
    lon: -0.127,
    photo: 'photo-1534235826754-0a3572d1d6d5',
  },
  { names: ['Tower Bridge'], lat: 51.505, lon: -0.075, photo: 'photo-1776549821153-070eaa245bc1' },
  {
    names: ['Musée du Louvre', 'Louvre Museum', 'Louvre'],
    lat: 48.861,
    lon: 2.336,
    photo: 'photo-1790281172120-4bc735f05053',
  },
  {
    names: ['Tour Eiffel', 'Eiffel Tower'],
    lat: 48.858,
    lon: 2.294,
    photo: 'photo-1722579756739-e100f1b42237',
  },
  {
    names: ['Big Ben', 'Elizabeth Tower'],
    lat: 51.501,
    lon: -0.125,
    photo: 'photo-1563898058049-34334adf1001',
  },
  {
    names: ['Sagrada Família', 'Basílica de la Sagrada Família', 'La Sagrada Família'],
    lat: 41.403,
    lon: 2.174,
    photo: 'photo-1792766805755-d1b643cf145e',
  },
  {
    names: ['Nationalmuseum', 'National Museum of Fine Arts'],
    lat: 59.329,
    lon: 18.078,
    commons: {
      file: 'Nationalmuseum_in_Stockholm.jpg',
      directory: '7/78',
      author: 'Dimitry B.',
      license: 'by/2.0',
    },
    visit: 'https://www.nationalmuseum.se/en/visit/opening-hours',
  },
  {
    names: ['Tre Kronor', 'Tre Kronor Museum', 'Museum Tre Kronor'],
    lat: 59.327,
    lon: 18.071,
    commons: {
      file: 'Museum_Tre_Konor_2009.jpg',
      directory: '2/20',
      author: 'Holger.Ellgaard',
      license: 'by-sa/3.0',
    },
    visit:
      'https://www.kungligaslotten.se/vara-besoksmal/kungliga-slottet/museum-tre-kronor/oppettider.html',
  },
  {
    names: ['Gustav III:s antikmuseum', "Gustav III's Museum of Antiquities"],
    lat: 59.327,
    lon: 18.071,
    commons: {
      file: "Gustav_III's_Museum_of_Antiquities,_Stockholm_(11)_(35457325183).jpg",
      directory: 'd/d1',
      author: 'Richard Mortel',
      license: 'by/2.0',
    },
    visit:
      'https://www.kungligaslotten.se/english/royal-palaces-and-sites/the-royal-palace/visit-us/practical-information-access/gustav-iiis-museum-of-antiquities.html',
  },
  {
    names: ['Medelhavsmuseet', 'Museum of Mediterranean & Near East Antiquities'],
    lat: 59.33,
    lon: 18.067,
    commons: {
      file: 'Medelhavsmuseet,_juli_2020a.jpg',
      directory: '5/57',
      author: 'Holger.Ellgaard',
      license: 'by-sa/4.0',
    },
    visit: 'https://www.medelhavsmuseet.se/en/visit',
  },
];

const labels = {
  en: ['Directions', 'Visitor information'],
  sv: ['Vägbeskrivning', 'Besöksinformation'],
  es: ['Cómo llegar', 'Información para visitantes'],
  fr: ['Itinéraire', 'Infos pratiques'],
  de: ['Route', 'Besucherinformationen'],
  it: ['Indicazioni', 'Informazioni per la visita'],
  pt: ['Direções', 'Informações para visitantes'],
  pl: ['Trasa', 'Informacje dla zwiedzających'],
  nl: ['Route', 'Bezoekersinformatie'],
  no: ['Veibeskrivelse', 'Besøksinformasjon'],
  da: ['Rutevejledning', 'Besøgsinformation'],
  fi: ['Reittiohjeet', 'Kävijätiedot'],
  tr: ['Yol tarifi', 'Ziyaretçi bilgileri'],
  ar: ['الاتجاهات', 'معلومات الزيارة'],
  zh: ['路线', '参观信息'],
  ja: ['経路', '利用案内'],
  ko: ['길찾기', '방문 안내'],
  hi: ['दिशाएँ', 'आगंतुक जानकारी'],
};

function valid({ latitude, longitude }) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}
export function matchLandmark(place) {
  if (!valid(place)) return;
  return places.find(
    (item) =>
      Math.abs(place.latitude - item.lat) < 0.006 &&
      Math.abs(place.longitude - item.lon) < 0.011 &&
      item.names.some((name) => name.toLowerCase() === place.name.trim().toLowerCase()),
  );
}

export function usePlacePhotos(rows, kind, locale, country) {
  const [photos, setPhotos] = useState(() => new Map());
  useEffect(() => {
    if (!rows?.length) return;
    const missing = rows.filter((place) => valid(place) && !matchLandmark(place));
    if (!missing.length) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    void findPhotos(missing, kind, locale, country, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPhotos(result);
      })
      .catch(() => {
        /* The place and its directions remain available without photos. */
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [rows, kind, locale, country]);
  return photos;
}

const sampleLabels = {
  en: 'Illustrative photo',
  sv: 'Exempelbild',
  es: 'Foto ilustrativa',
  fr: 'Photo d’illustration',
  de: 'Beispielbild',
  it: 'Foto illustrativa',
  pt: 'Foto ilustrativa',
  pl: 'Zdjęcie poglądowe',
  nl: 'Voorbeeldfoto',
  no: 'Illustrasjonsfoto',
  da: 'Illustrationsfoto',
  fi: 'Kuvituskuva',
  tr: 'Temsili fotoğraf',
  ar: 'صورة توضيحية',
  zh: '示意照片',
  ja: 'イメージ写真',
  ko: '예시 사진',
  hi: 'उदाहरण चित्र',
};
const unavailablePhotoLabels = {
  en: 'Photo unavailable',
  sv: 'Bild saknas',
  es: 'Foto no disponible',
  fr: 'Photo indisponible',
  de: 'Foto nicht verfügbar',
  it: 'Foto non disponibile',
  pt: 'Foto indisponível',
  pl: 'Zdjęcie niedostępne',
  nl: 'Foto niet beschikbaar',
  no: 'Bilde ikke tilgjengelig',
  da: 'Billede ikke tilgængeligt',
  fi: 'Kuva ei ole saatavilla',
  tr: 'Fotoğraf mevcut değil',
  ar: 'الصورة غير متوفرة',
  zh: '照片不可用',
  ja: '写真は利用できません',
  ko: '사진을 사용할 수 없습니다',
  hi: 'फ़ोटो उपलब्ध नहीं है',
};

function PhotoUnavailable({ locale }) {
  const label = unavailablePhotoLabels[locale] ?? unavailablePhotoLabels.en;
  return (
    <div className={styles.photoPlaceholder}>
      <ImageOff size={28} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

const nightlifeSamples = {
  bars: [
    'photo-1514933651103-005eec06c04b',
    'photo-1572116469696-31de0f17cc34',
    'photo-1551024709-8f23befc6f87',
    'photo-1543007630-9710e4a00a20',
    'photo-1470337458703-46ad1756a187',
    'photo-1510812431401-41d2bd2722f3',
  ],
  nightclubs: [
    'photo-1566737236500-c8ac43014a67',
    'photo-1514525253161-7a46d19cd819',
    'photo-1516450360452-9312f5e86fc7',
    'photo-1492684223066-81342ee5ff30',
    'photo-1470229722913-7c0e2dbbafd3',
    'photo-1501386761578-eac5c94b800a',
  ],
};
const samples = {
  beach: [
    'Bondi_from_above.jpg',
    'Camps_bay_beach.jpg',
    'Platja_de_la_Ricarda.JPG',
    'Praia_de_Copacabana_-_RJ.jpg',
    'Platja_del_Parc_del_Litoral,_panoràmica.jpg',
  ],
  museum: [
    'Doll_collection_at_the_Stockholm_Toy_Museum.jpg',
    'Powerhouse_Museum,_Sydney,_Australia.jpg',
    'Crown,_sceptre,_orb_&_key_of_the_King_of_Sweden_2014.jpg',
    'ArkDes_entrance_by_night.jpg',
    '(1)Australian_Museum.jpg',
  ],
};
export function PlacePhoto({
  place,
  fallback = /** @type {any} */ (undefined),
  illustration = /** @type {any} */ (null),
  kind = '',
  index = 0,
  locale = 'en',
}) {
  const item = matchLandmark(place) ?? (fallback ? { commons: fallback, photo: undefined } : null);
  const files = samples[kind];
  const sample =
    files && places.find((entry) => entry.commons?.file === files[index % files.length])?.commons;
  const label = sampleLabels[locale] ?? sampleLabels.en;
  const pool = nightlifeSamples[kind];
  // The final placeholder is local, so even a complete image provider outage preserves the card.
  // Never label this placeholder as a venue photo or retry failed downloads indefinitely.
  const placeholder = pool || files ? <PhotoUnavailable locale={locale} /> : illustration;
  const backup = pool ? (
    <CardImage
      key={pool[index % pool.length]}
      photo={pool[index % pool.length]}
      label={label}
      replacement={
        <CardImage
          key={pool[(index + 1) % pool.length]}
          photo={pool[(index + 1) % pool.length]}
          label={label}
          replacement={placeholder}
        />
      }
    />
  ) : files ? (
    <CardImage
      photo={
        kind === 'beach' ? 'photo-1507525428034-b723cf961d3e' : 'photo-1534235826754-0a3572d1d6d5'
      }
      label={label}
      replacement={placeholder}
    />
  ) : (
    placeholder
  );
  const example =
    sample && sample.file !== item?.commons?.file ? (
      <CardImage key={sample.file} commons={sample} label={label} replacement={backup} />
    ) : (
      backup
    );
  if (!item?.photo && !item?.commons) return example;
  return (
    <CardImage
      key={item.commons?.file ?? item.photo}
      photo={item.photo}
      commons={item.commons}
      replacement={example}
    />
  );
}
function CardImage({
  photo = '',
  commons = /** @type {any} */ (undefined),
  label = '',
  replacement = /** @type {any} */ (null),
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return replacement;
  const fileName = commons && encodeURIComponent(commons.file);
  const src = commons
    ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${commons.directory}/${fileName}/500px-${fileName}`
    : `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=800&h=450&q=80`;
  const image = (
    <Image
      src={src}
      width={800}
      height={450}
      className={styles.photo}
      alt=""
      unoptimized
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
  if (!commons) {
    return label ? (
      <figure className={styles.figure}>
        {image}
        <figcaption>{label}</figcaption>
      </figure>
    ) : (
      image
    );
  }
  const { author, file, license } = commons;
  const publicDomain = license === 'PD';
  const zero = license.startsWith('zero/');
  return (
    <figure className={styles.figure}>
      {image}
      <figcaption>
        {label && (
          <>
            <strong>{label}</strong>
            {' · '}
          </>
        )}
        <a
          href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {author}
        </a>
        {' · '}
        <a
          href={
            publicDomain
              ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}#Licensing`
              : `https://creativecommons.org/${zero ? 'publicdomain' : 'licenses'}/${license}/`
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          {publicDomain
            ? 'Public domain'
            : zero
              ? 'CC0 1.0'
              : `CC ${license.toUpperCase().replace('/', ' ')}`}
        </a>
      </figcaption>
    </figure>
  );
}

const photoLabels = {
  en: 'Find photos',
  sv: 'Sök bilder',
  es: 'Buscar fotos',
  fr: 'Rechercher des photos',
  de: 'Fotos suchen',
  it: 'Cerca foto',
  pt: 'Buscar fotos',
  pl: 'Szukaj zdjęć',
  nl: 'Foto’s zoeken',
  no: 'Finn bilder',
  da: 'Find billeder',
  fi: 'Etsi kuvia',
  tr: 'Fotoğraf ara',
  ar: 'البحث عن صور',
  zh: '查找照片',
  ja: '写真を検索',
  ko: '사진 검색',
  hi: 'फ़ोटो खोजें',
};
export function VisitLinks({ place, locale, photoLocation = '' }) {
  const hasCoordinates = valid(place);
  if (!hasCoordinates && !photoLocation) return null;
  const photoLabel = photoLabels[locale] ?? photoLabels.en;
  const query = [place.name, place.formattedAddress ?? photoLocation].join(' ');
  const [directions, info] = labels[locale] ?? labels.en;
  const visit = matchLandmark(place)?.visit;
  return (
    <div className={styles.links}>
      {hasCoordinates && (
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${directions} · ${place.name}`}
        >
          <MapPinned size={16} aria-hidden="true" />
          {directions}
        </a>
      )}
      {photoLocation && (
        <a
          href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${photoLabel} · ${place.name}`}
        >
          {photoLabel}
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
      {visit && (
        <a
          href={visit}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${info} · ${place.name}`}
        >
          {info}
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
