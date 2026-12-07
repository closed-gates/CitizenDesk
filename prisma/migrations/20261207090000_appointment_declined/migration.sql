-- An office can refuse a visit request. A declined row no longer holds the time.
ALTER TYPE "AppointmentStatus" ADD VALUE 'DECLINED';
