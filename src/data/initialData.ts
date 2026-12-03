import type {
  FestivalHolidayInfo,
  LeaveRequest,
  LockTransfer,
  Nurse,
} from '../types';

export const UOT_PAIRS: Record<number, { label: string; nurseIds: [number, number] }> = {
  1: { label: 'คู่ 1 (ภูริชญา - ฐาปนี)', nurseIds: [9, 28] },
  2: { label: 'คู่ 2 (กุลธิดา - สกุณา)', nurseIds: [23, 29] },
  3: { label: 'คู่ 3 (ปรียานุช - พัสตราภรณ์)', nurseIds: [20, 39] },
  4: { label: 'คู่ 4 (พิมพจี - นันทิกานต์)', nurseIds: [35, 45] },
};

export const INITIAL_NURSES: Nurse[] = [
  { id: 1, name: 'นางสุดธิดา อินทร์ประสิทธิ์', shortName: 'สุดธิดา', position: 'พยาบาลวิชาชีพชำนาญการพิเศษ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 2, name: 'นางสายพิณ อินทิยศ', shortName: 'สายพิณ', position: 'พยาบาลวิชาชีพชำนาญการพิเศษ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 3, name: 'นางอนงค์ แต้มคม', shortName: 'อนงค์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 4, name: 'นางขวัญศศิธร แก้วเมืองเพชร', shortName: 'ขวัญศศิธร', position: 'พยาบาลวิชาชีพชำนาญการพิเศษ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 5, name: 'นางนารี ไชยศิริ', shortName: 'นารี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 11, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 6, name: 'นางบังอร ถาวรรัตน์', shortName: 'บังอร', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 1, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 7, name: 'น.ส.สินิทธ์ ท่นไชย', shortName: 'สินิทธ์', position: 'พยาบาลวิชาชีพชำนาญการพิเศษ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 8, name: 'นางวารี เดชวงศ์ญา', shortName: 'วารี', position: 'พยาบาลวิชาชีพชำนาญการพิเศษ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 9, name: 'นางภูริชญา พิศปิงคำ', shortName: 'ภูริชญา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 7, uotPairId: 1, canDoSot: false, canDoOtc: false, active: true },
  { id: 10, name: 'นางพวงพิกุล กำไร', shortName: 'พวงพิกุล', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, otcLightOnly: true, active: true },
  { id: 11, name: 'น.ส.วิจิตรา จิตมั่น', shortName: 'วิจิตรา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 12, name: 'นางณฐอร ศิริพันธุ์', shortName: 'ณฐอร', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 13, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 13, name: 'นางสาวิตรี สอนนอก', shortName: 'สาวิตรี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 14, name: 'น.ส.จันทิมา เปียงใจ', shortName: 'จันทิมา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 15, name: 'น.ส.เกศินี มีคม', shortName: 'เกศินี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 12, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 16, name: 'น.ส.สุภาพร เผ่าตัน', shortName: 'สุภาพร', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 15, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 17, name: 'น.ส.พีรญา ปัญโญใหญ่', shortName: 'พีรญา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 17, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 18, name: 'น.ส.ปวีณา มูลประเสริฐ', shortName: 'ปวีณา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 2, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 19, name: 'น.ส.จิตฤทัย ทิสม', shortName: 'จิตฤทัย', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 1, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 20, name: 'น.ส.ปรียานุช มนทา', shortName: 'ปรียานุช', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 12, uotPairId: 3, canDoSot: false, canDoOtc: false, active: true },
  { id: 21, name: 'นางปิยนันท์ ดลเฉลิมพรรค', shortName: 'ปิยนันท์', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 22, name: 'น.ส.ราตรีกุล การดี', shortName: 'ราตรีกุล', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 23, name: 'น.ส.กุลธิดา ไชยวุฒิ', shortName: 'กุลธิดา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 16, uotPairId: 2, canDoSot: false, canDoOtc: false, active: true },
  { id: 24, name: 'น.ส.ศรัญญา ใจเอื้อน', shortName: 'ศรัญญา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 10, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 25, name: 'นางศิณีนาถ ยาวังเสน', shortName: 'ศิณีนาถ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 20, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 26, name: 'น.ส.นารีนารถ เดี่ยวรัตนกุล', shortName: 'นารีนารถ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 27, name: 'น.ส.เกวลิน สินธุ์ชัยวิชญ์', shortName: 'เกวลิน', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 5, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 28, name: 'นางฐาปนี ขัดลิ', shortName: 'ฐาปนี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 6, uotPairId: 1, canDoSot: false, canDoOtc: false, active: true },
  { id: 29, name: 'นางสกุณา สิยานันท์', shortName: 'สกุณา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 8, uotPairId: 2, canDoSot: false, canDoOtc: false, active: true },
  { id: 30, name: 'น.ส.โสวิภา พลโชตธนากุล', shortName: 'โสวิภา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 31, name: 'นางพิมพ์ประภา แสนเตชะ', shortName: 'พิมพ์ประภา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 14, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 32, name: 'น.ส.สรินธร อุดทาคำ', shortName: 'สรินธร', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 2, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 33, name: 'น.ส.ทิพย์สุดา ตั๋นชุ่ม', shortName: 'ทิพย์สุดา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 11, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 34, name: 'น.ส.สุวิมล ปินตาแสน', shortName: 'สุวิมล ป.', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 7, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 35, name: 'น.ส.พิมพจี ตาอ้าย', shortName: 'พิมพจี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 6, uotPairId: 4, canDoSot: false, canDoOtc: false, active: true },
  { id: 36, name: 'นางพิมผกา สุขประเสริฐ', shortName: 'พิมผกา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 9, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 37, name: 'น.ส.วิภาวรรณ เชียงทอง', shortName: 'วิภาวรรณ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 19, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 38, name: 'น.ส.พิสินี ดอกบัวนาค', shortName: 'พิสินี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 18, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 39, name: 'น.ส.พัสตราภรณ์ ฝั้นตาเกี้ยว', shortName: 'พัสตราภรณ์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 21, uotPairId: 3, canDoSot: false, canDoOtc: false, active: true },
  { id: 40, name: 'น.ส.สุวิชชา จุมปาทอง', shortName: 'สุวิชชา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 4, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 41, name: 'น.ส.กนกพิชญ์ ชมภูศรี', shortName: 'กนกพิชญ์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'OTC', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: true, active: true },
  { id: 42, name: 'น.ส.กัลยรักษ์ หล้าเมือง', shortName: 'กัลยรักษ์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 43, name: 'น.ส.ศิริวรรณ ไชยเมืองชื่น', shortName: 'ศิริวรรณ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 9, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 44, name: 'น.ส.สุเปญญา สร้อยเงิน', shortName: 'สุเปญญา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 17, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 45, name: 'น.ส.นันทิกานต์ สถาพร', shortName: 'นันทิกานต์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 5, uotPairId: 4, canDoSot: false, canDoOtc: false, active: true },
  { id: 46, name: 'น.ส.จินดามาศ เขียวสา', shortName: 'จินดามาศ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 19, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 47, name: 'น.ส.ยุพาวรรณ ฉิมพาลี', shortName: 'ยุพาวรรณ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 10, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 48, name: 'น.ส.ผุสดี สุรงครัตน์', shortName: 'ผุสดี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 15, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 49, name: 'น.ส.สาลิณี จิตบาน', shortName: 'สาลิณี', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'NO_OT', lockId: null, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 50, name: 'น.ส.กมลชนก วงศ์สุวรรณ', shortName: 'กมลชนก ว.', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 18, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 51, name: 'น.ส.ธมนพัณณ์ นิศาวัฒนานันท์', shortName: 'ธมนพัณณ์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 3, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 52, name: 'น.ส.ทิพวรรณ สิมรัมย์', shortName: 'ทิพวรรณ', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 4, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 53, name: 'น.ส.สุวิมล สร้อยทอง', shortName: 'สุวิมล ส.', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 14, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 54, name: 'น.ส.เขมิกา คำแก้ว', shortName: 'เขมิกา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 16, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 55, name: 'น.ส.ศิรินทร์ทิพย์ ศิลปวรณ์วิวัฒน์', shortName: 'ศิรินทร์ทิพย์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 21, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 56, name: 'น.ส.พัชรินทร์ ดวงฟู', shortName: 'พัชรินทร์', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 13, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 57, name: 'น.ส.เกวลี มีคม', shortName: 'เกวลี', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 20, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 58, name: 'น.ส.ศุภัทรศร สะกีพันธ์', shortName: 'ศุภัทรศร', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 4, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 59, name: 'น.ส.ชุติณัฏกาญจน์ สุวรรณจักร์', shortName: 'ชุติณัฏกาญจน์', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'SOT', lockId: null, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 60, name: 'น.ส.จารุวรรณ พินทิสืบ', shortName: 'จารุวรรณ', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 8, uotPairId: null, canDoSot: false, canDoOtc: false, active: true },
  { id: 61, name: 'น.ส.วรรณา สามทมิตร', shortName: 'วรรณา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 3, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 62, name: 'น.ส.จิราพร ประดิษฐพุ่ม', shortName: 'จิราพร', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 16, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 63, name: 'น.ส.เมวิกา รินเชียง', shortName: 'เมวิกา', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 9, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 64, name: 'น.ส.เพียงเพ็ญ โนราช', shortName: 'เพียงเพ็ญ', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 3, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 65, name: 'น.ส.ปัทมา ปิมมา', shortName: 'ปัทมา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 14, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 66, name: 'น.ส.รวิสรา หน่อโอย', shortName: 'รวิสรา', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 7, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 67, name: 'น.ส.ธนัชชา พงศ์สินวัฒน์', shortName: 'ธนัชชา พ.', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 5, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 68, name: 'น.ส.ธนัชชา เลาซาง', shortName: 'ธนัชชา ล.', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 2, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 69, name: 'น.ส.ชลธิชา แซ่ว่าง', shortName: 'ชลธิชา', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 6, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 70, name: 'น.ส.พิมสวิยา คำหนัก', shortName: 'พิมสวิยา', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 11, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 71, name: 'น.ส.อลิสา คำแปงเชื้อ', shortName: 'อลิสา', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 15, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 72, name: 'น.ส.เบญจพร อ่อนจันทร์', shortName: 'เบญจพร', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'SOT', lockId: null, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 73, name: 'น.ส.ศุภวรรณ โพธิ์เสือ', shortName: 'ศุภวรรณ', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'LOCK', lockId: 17, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 74, name: 'น.ส.กานต์ธิดา ปาแสน', shortName: 'กานต์ธิดา', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 18, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 75, name: 'น.ส.สุภาภรณ์ ดวงติ๊บ', shortName: 'สุภาภรณ์', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 20, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 76, name: 'น.ส.สิรีธร น้อยทูล', shortName: 'สิรีธร', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 13, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 77, name: 'น.ส.ศุภกัญญา วังวรรณรัตน์', shortName: 'ศุภกัญญา', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 10, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 78, name: 'น.ส.สุดาธร สุมา', shortName: 'สุดาธร', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 19, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 79, name: 'น.ส.ปภาดา เครือสาร', shortName: 'ปภาดา', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 12, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 80, name: 'น.ส.สิริพร ชุ่มมงคล', shortName: 'สิริพร', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 1, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 81, name: 'น.ส.มธุรส นันต๊ะภาพ', shortName: 'มธุรส', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'LOCK', lockId: 21, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 82, name: 'น.ส.พัชริดา จะมัง', shortName: 'พัชริดา', position: 'พยาบาลวิชาชีพ', roleGroup: 'LOCK', lockId: 8, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 83, name: 'น.ส.รัชริษา ศรีชมภู', shortName: 'รัชริษา', position: 'พยาบาลวิชาชีพชำนาญการ', roleGroup: 'SOT', lockId: null, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 84, name: 'น.ส.รุ่งนภา หล้ากันทา', shortName: 'รุ่งนภา', position: 'พยาบาลวิชาชีพ', roleGroup: 'SOT', lockId: null, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
  { id: 85, name: 'น.ส.กมลชนก สืบปาละ', shortName: 'กมลชนก ส.', position: 'พยาบาลวิชาชีพปฏิบัติการ', roleGroup: 'SOT', lockId: null, uotPairId: null, canDoSot: true, canDoOtc: false, active: true },
];

export const INITIAL_LEAVES: LeaveRequest[] = [];

export const INITIAL_TRANSFERS: LockTransfer[] = [];

/**
 * Thai fixed public holidays and Buddhist holidays (2568–2571 BE).
 */
export function getFestivalHolidays(
  yearBE: number,
  month: number
): FestivalHolidayInfo[] {
  const daysInMonth = getDaysInMonth(yearBE, month);
  const items: FestivalHolidayInfo[] = [];

  const fixedByMonth: Record<number, FestivalHolidayInfo[]> = {
    1: [{ day: 1, name: 'วันขึ้นปีใหม่', isMajorFestival: true }],
    4: [
      { day: 6, name: 'วันจักรี', isMajorFestival: false },
      { day: 13, name: 'วันสงกรานต์', isMajorFestival: true },
      { day: 14, name: 'วันสงกรานต์', isMajorFestival: true },
      { day: 15, name: 'วันสงกรานต์', isMajorFestival: true },
    ],
    5: [
      { day: 1, name: 'วันแรงงานแห่งชาติ', isMajorFestival: false },
      { day: 4, name: 'วันฉัตรมงคล', isMajorFestival: false },
    ],
    6: [{ day: 3, name: 'วันเฉลิมฯ พระราชินี', isMajorFestival: false }],
    7: [{ day: 28, name: 'วันเฉลิมฯ ร.10', isMajorFestival: false }],
    8: [{ day: 12, name: 'วันแม่แห่งชาติ', isMajorFestival: true }],
    10: [
      { day: 13, name: 'วันนวมินทรมหาราช', isMajorFestival: false },
      { day: 23, name: 'วันปิยมหาราช', isMajorFestival: false },
    ],
    12: [
      { day: 5, name: 'วันพ่อแห่งชาติ', isMajorFestival: true },
      { day: 10, name: 'วันรัฐธรรมนูญ', isMajorFestival: false },
      { day: 31, name: 'วันสิ้นปี', isMajorFestival: true },
    ],
  };

  for (const f of fixedByMonth[month] ?? []) {
    if (f.day <= daysInMonth) items.push(f);
  }

  // Thai Buddhist holidays (มาฆบูชา, วิสาขบูชา, อาสาฬหบูชา, เข้าพรรษา) for 2568–2571
  const buddhistHolidays: Record<number, Record<number, FestivalHolidayInfo[]>> = {
    2568: {
      2: [{ day: 12, name: 'วันมาฆบูชา', isMajorFestival: false }],
      5: [{ day: 11, name: 'วันวิสาขบูชา', isMajorFestival: false }],
      7: [
        { day: 10, name: 'วันอาสาฬหบูชา', isMajorFestival: false },
        { day: 11, name: 'วันเข้าพรรษา', isMajorFestival: false },
      ],
    },
    2569: {
      3: [{ day: 3, name: 'วันมาฆบูชา', isMajorFestival: false }],
      5: [{ day: 31, name: 'วันวิสาขบูชา', isMajorFestival: false }],
      7: [
        { day: 29, name: 'วันอาสาฬหบูชา', isMajorFestival: false },
        { day: 30, name: 'วันเข้าพรรษา', isMajorFestival: false },
      ],
    },
    2570: {
      2: [{ day: 21, name: 'วันมาฆบูชา', isMajorFestival: false }],
      5: [{ day: 20, name: 'วันวิสาขบูชา', isMajorFestival: false }],
      7: [
        { day: 18, name: 'วันอาสาฬหบูชา', isMajorFestival: false },
        { day: 19, name: 'วันเข้าพรรษา', isMajorFestival: false },
      ],
    },
    2571: {
      2: [{ day: 10, name: 'วันมาฆบูชา', isMajorFestival: false }],
      5: [{ day: 8, name: 'วันวิสาขบูชา', isMajorFestival: false }],
      7: [
        { day: 6, name: 'วันอาสาฬหบูชา', isMajorFestival: false },
        { day: 7, name: 'วันเข้าพรรษา', isMajorFestival: false },
      ],
    },
  };

  for (const b of buddhistHolidays[yearBE]?.[month] ?? []) {
    if (b.day <= daysInMonth && !items.some((i) => i.day === b.day)) {
      items.push(b);
    }
  }

  return items.sort((a, b) => a.day - b.day);
}

/**
 * Default holidays for a given Buddhist Era year and 1-based month.
 * Includes weekends plus major Thai fixed & Buddhist public holidays, and uses exact
 * Dec 2569 holidays from the hospital's official แบบ คต.2 template.
 */
export function getDefaultHolidays(yearBE: number, month: number): number[] {
  if (yearBE === 2569 && month === 12) {
    return [5, 6, 7, 10, 12, 13, 16, 19, 20, 26, 27, 31];
  }

  const yearCE = yearBE - 543;
  const daysInMonth = new Date(yearCE, month, 0).getDate();
  const holidays = new Set<number>();

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(yearCE, month - 1, d).getDay();
    if (dow === 0 || dow === 6) {
      holidays.add(d);
    }
  }

  const festivals = getFestivalHolidays(yearBE, month);
  for (const f of festivals) {
    holidays.add(f.day);
  }

  // Substitute holiday if weekend overlaps a festival holiday (next non-holiday weekday)
  for (const f of festivals) {
    const dow = new Date(yearCE, month - 1, f.day).getDay();
    if (dow === 6 || dow === 0) {
      let sub = f.day + 1;
      while (sub <= daysInMonth && holidays.has(sub)) {
        sub++;
      }
      if (sub <= daysInMonth) {
        holidays.add(sub);
      }
    }
  }

  return Array.from(holidays).sort((a, b) => a - b);
}

export function getDaysInMonth(yearBE: number, month: number): number {
  return new Date(yearBE - 543, month, 0).getDate();
}

export function getWeekdayIndex(yearBE: number, month: number, day: number): number {
  return new Date(yearBE - 543, month - 1, day).getDay();
}
