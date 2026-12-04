export const PERMANENT_COPYRIGHT =
  '© Zulfian Eko Putra_SMP NEGERI 004 JAMBI - Copyright 2026' as const;

export interface SchoolProfile {
  school_name: string;
  school_npsn: string;
  school_jenjang: string;
  school_address: string;
  school_phone: string;
  school_email: string;
  school_website: string;
  school_headmaster: string;
  school_headmaster_nip: string;
  school_logo: string;
}

export const DEFAULT_SCHOOL_PROFILE: SchoolProfile = {
  school_name: 'SMP NEGERI 004 JAMBI',
  school_npsn: '',
  school_jenjang: 'SMP / MTs',
  school_address: '',
  school_phone: '',
  school_email: '',
  school_website: '',
  school_headmaster: '',
  school_headmaster_nip: '',
  school_logo: '',
};
