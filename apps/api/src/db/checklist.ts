/** Default pre-flight checklist. The Leader edits it in Settings; the seed only writes it over an untouched list. */

// Labels of the first placeholder list. A database that still has them gets the list below.
export const OLD_CHECKLIST_LABELS = [
  'Kunci spar sayap, kontrol permukaan, dan clevis aman',
  'Telemetri GCS terhubung, 3D GPS fix & RSSI/LQ normal',
  'Cek arah deflect aileron/elevator/rudder (FBWA test)',
  'Pitot tube terbuka & kalibrasi airspeed sensor diverifikasi',
  'Mekanisme payload dropping dicoba manual & terkunci rapat',
];

type Item = [label: string, only?: { division?: 'LELA' | 'FW'; optional?: true }];

const SECTIONS: [section: string, items: Item[]][] = [
  ['Persiapan', [
    ['Terpal digelar, area kerja dan jalur takeoff aman'],
    ['Helm K3 sudah dipakai'],
    ['Jaring penangkap wahana siap', { optional: true }],
  ]],
  ['Airframe', [
    ['Body terpasang kuat: sayap, spar, ekor, dan clevis tidak goyang'],
    ['Posisi motor: offset 3° ke kanan dari center', { division: 'LELA' }],
    ['Posisi motor: netral, lurus di center', { division: 'FW' }],
    ['CG dan balancing pas di titik'],
    ['Pitot tube bersih, airspeed terkalibrasi (jika terpasang)', { optional: true }],
  ]],
  ['Elektrik', [
    ['Wiring dan konektor rapi, terkunci, tidak ada kabel terkelupas'],
    ['FC menyala normal'],
    ['Jarak antena HM dan ELRS aman, tidak saling ganggu'],
    ['Antena remote dan telemetry sudah di luar bodi'],
    ['Semua servo di posisi netral'],
  ]],
  ['Program', [
    ['Kalibrasi accel dan level selesai'],
    ['Kalibrasi kompas: mulai hadap utara, putar searah jarum jam'],
    ['Program dan parameter sudah sesuai misi'],
    ['Servo out dan trim: arah benar, tidak miring'],
    ['Mode AUTO dan waypoint sudah dicek'],
    ['Mekanisme dropping sudah dites', { optional: true }],
  ]],
  ['Pilot', [
    ['FBWA: tarik stik, elevator naik. Angkat hidung 90°, elevator melawan ke bawah'],
    ['Thrust motor normal, tanpa getaran aneh, area propeller kosong'],
  ]],
  ['Final Check', [
    ['Kamera terpasang dan dilakban kuat'],
    ['Reboot FC'],
    ['GPS sudah fix dan telemetry tersambung'],
    ['OBS Studio sudah record'],
    ['Double check CG setelah semua komponen terpasang'],
    ['Semua kru konfirmasi siap, area takeoff clear'],
  ]],
];

export function defaultChecklist(divisionIds: { LELA?: string; FW?: string }) {
  let sortOrder = 0;
  const rows = [];
  for (const [section, items] of SECTIONS) {
    for (const [label, only] of items) {
      // The two motor lines are one step, so they share a number.
      if (only?.division !== 'FW') sortOrder += 1;
      if (only?.division && !divisionIds[only.division]) continue;
      rows.push({
        divisionId: only?.division ? divisionIds[only.division]! : null,
        section,
        label,
        sortOrder,
        isRequired: !only?.optional,
      });
    }
  }
  return rows;
}
