


import { shiftDay, weekdayOf } from './dates.js';

const isWeekday = (date) => {
  const weekday = weekdayOf(date);
  return weekday >= 1 && weekday <= 5;
};



const HOLIDAYS = new Set(['01-01', '01-02', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08', '02-23', '03-08', '05-01', '05-09', '06-12', '11-04']);
 
const SHIFTED_HOLIDAYS = ['02-23', '03-08', '05-01', '05-09', '06-12', '11-04'];

function shiftedHoliday(date) {
  if (!isWeekday(date)) return false;
   
  for (let day = shiftDay(date, -1); !isWeekday(day) || HOLIDAYS.has(day.slice(5)); day = shiftDay(day, -1)) {
    if (!isWeekday(day) && SHIFTED_HOLIDAYS.includes(day.slice(5))) return true;
  }
  return false;
}

 
export function isRestDay(date) {
  return !isWeekday(date) || HOLIDAYS.has(date.slice(5)) || shiftedHoliday(date);
}
