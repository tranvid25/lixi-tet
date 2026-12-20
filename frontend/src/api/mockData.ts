import type { Fortune, VoteQuestion, ZodiacId } from '../types/api.ts';

export const MOCK_FORTUNES: Fortune[] = [
  {
    id: 'q01',
    name: 'Quẻ Lương Về Đúng Hẹn',
    verdict: 'Năm 2027 ví bạn dày hơn cả tập tài liệu trước ngày thi. Shipper gọi tên bạn như gọi người yêu cũ.',
    stats: { money: 5, love: 3, health: 4 },
    advice: 'Chốt đơn vừa thôi kẻo cuối tháng lại hỏi “tiền bay đi đâu hết”.',
  },
  {
    id: 'q02',
    name: 'Quẻ Hết Đau Lưng',
    verdict: 'Cột sống 2027 thẳng tắp như niềm tin vào tình yêu. Ngồi deadline 8 tiếng không cần dán Salonpas.',
    stats: { money: 3, love: 4, health: 5 },
    advice: 'Uống đủ nước và đứng dậy vươn vai trước khi thành con tôm.',
  },
  {
    id: 'q03',
    name: 'Quẻ Hào Quang Rực Rỡ',
    verdict: 'Đi họp lớp năm nay bạn chính là nhân vật chính. Đến cả cô hàng xóm khó tính cũng phải xin vía.',
    stats: { money: 4, love: 5, health: 4 },
    advice: 'Giữ năng lượng tích cực, nhớ cười tươi khi có người hỏi lương.',
  },
  {
    id: 'q04',
    name: 'Quẻ Né Câu Hỏi Cưới',
    verdict: 'Kỹ năng né câu “bao giờ lấy chồng/vợ” của bạn đạt trình thượng thừa, phản công bằng nụ cười công nghiệp.',
    stats: { money: 4, love: 2, health: 5 },
    advice: 'Cứ trả lời “tới lúc có người đủ tốt thì mời bác đi ăn cỗ”.',
  },
  {
    id: 'q05',
    name: 'Quẻ Thoát Ế Bất Ngờ',
    verdict: 'Crush nhắn tin trước trong đêm mùng 3. Nếu không phải nhờ giữ hộ mèo thì chúc mừng bạn đã thắng đời 1-0!',
    stats: { money: 3, love: 5, health: 4 },
    advice: 'Đừng seen rồi để 3 tiếng mới rep, mất vía ráng chịu.',
  },
  {
    id: 'q06',
    name: 'Quẻ Lì Xì Đầy Tay',
    verdict: 'Túi áo năm nay nặng trĩu phong bao đỏ. Trẻ con nhìn thấy bạn từ xa đã tự động xếp hàng chúc Tết.',
    stats: { money: 5, love: 3, health: 3 },
    advice: 'Nhớ chia ra quỹ tiết kiệm trước khi lỡ tay mua trà sữa cả tuần.',
  },
  {
    id: 'q07',
    name: 'Quẻ Ngủ Đủ Giấc',
    verdict: 'Trí tuệ tỉnh táo, đêm ngủ ngon 8 tiếng, không còn lướt điện thoại tới 3 giờ sáng tự suy diễn.',
    stats: { money: 3, love: 4, health: 5 },
    advice: 'Đặt điện thoại xa giường 2 mét là đời tự nhiên sáng lạn.',
  },
  {
    id: 'q08',
    name: 'Quẻ Ăn Tết Không Tăng Cân',
    verdict: 'Kỳ tích y học gọi tên bạn: ăn ba khoanh bánh chưng, hai đĩa giò thủ mà cân nặng vẫn đứng im.',
    stats: { money: 3, love: 4, health: 5 },
    advice: 'Đừng khoe to quá kẻo cả nhà bắt chia bí kíp trao đổi chất.',
  },
  {
    id: 'q09',
    name: 'Quẻ Sếp Tự Tăng Lương',
    verdict: 'Chưa kịp mở miệng đòi quyền lợi, tin nhắn ting ting báo thưởng đã làm rơi cả ly cà phê sáng.',
    stats: { money: 5, love: 3, health: 4 },
    advice: 'Làm tốt thì cứ tự tin nhận công, đừng khiêm tốn quá.',
  },
  {
    id: 'q10',
    name: 'Quẻ Đi Chơi Không Mưa',
    verdict: 'Mỗi chuyến du lịch của bạn đều nắng đẹp như filter. Lịch trình lên đâu trúng đó, không bị hủy vé.',
    stats: { money: 4, love: 4, health: 4 },
    advice: 'Xách balo lên thôi, đừng để kèo bạn bè thành kèo “để hôm nào”.',
  },
  {
    id: 'q11',
    name: 'Quẻ Bình Yên Như Nước',
    verdict: 'Drama tự động đi vòng qua nhà bạn. Tâm bất biến giữa dòng đời vạn thính và tin đồn.',
    stats: { money: 4, love: 3, health: 5 },
    advice: 'Hạn chế hóng chuyện quá khuya, bảo toàn năng lượng cho việc chính.',
  },
  {
    id: 'q12',
    name: 'Quẻ Mua Gì Cũng Hời',
    verdict: 'Mỗi lần bấm thanh toán đều trúng voucher sâu nhất. Săn sale như một bộ môn nghệ thuật đỉnh cao.',
    stats: { money: 5, love: 2, health: 4 },
    advice: 'Chỉ mua thứ thật sự cần, đừng vì rẻ 50% mà rước đồ thừa.',
  },
];

export const MOCK_VOTE_QUESTIONS: VoteQuestion[] = [
  { id: 'v1', text: 'Ai giàu nhất năm 2027?', title: 'Đại gia tương lai' },
  { id: 'v2', text: 'Ai bị hỏi “bao giờ cưới” nhiều nhất?', title: 'Nạn nhân mâm cỗ' },
  { id: 'v3', text: 'Ai ngủ nướng xuyên mùng 1 đến mùng 3?', title: 'Đại sứ chăn ấm' },
  { id: 'v4', text: 'Ai hát karaoke cháy nhất nhưng lệch tông nhất?', title: 'Giọng ca bất tử' },
  { id: 'v5', text: 'Ai dễ “nổ kèo” chốt đơn du lịch đầu năm nhất?', title: 'Chiến thần xê dịch' },
];

export const MOCK_FUN_WISHES: string[] = [
  'Chúc năm 2027 tiền vô như nước sông Đà, tiền ra nhỏ giọt như cà phê phin!',
  'Chúc bạn nhan sắc thăng hạng, deadline tránh xa, crush chủ động nhắn tin!',
  'Chúc cả năm ăn ngon ngủ kỹ, sáng dậy không đau lưng, tối về không overthinking!',
  'Chúc bạn đi đâu cũng gặp quý nhân, mua gì cũng trúng mã freeship tối đa!',
];

export const MOCK_FUN_DARES: string[] = [
  'Hát một đoạn nhạc Tết bất kỳ kèm vũ đạo tự chế trong 20 giây!',
  'Kể một chuyện xấu hổ nhất năm qua mà chưa ai trong phòng biết!',
  'Gọi điện/nhắn tin chúc Tết ngọt lịm cho một người thân trước mặt cả phòng!',
  'Nói 5 lời khen thật lòng về người ngồi cạnh (hoặc người ngay trên danh sách)!',
  'Đọc một bài thơ con cóc chúc Tết có chứa tên của chủ phòng!',
];

export const MOCK_DEMO_GUESTS: Array<{ name: string; avatar: ZodiacId }> = [
  { name: 'Bé Na', avatar: 'meo' },
  { name: 'Anh Hai', avatar: 'thin' },
  { name: 'Chị Ba', avatar: 'ty' },
  { name: 'Cu Tí', avatar: 'ngo' },
  { name: 'Bác Tư', avatar: 'suu' },
  { name: 'Cô Út', avatar: 'hoi' },
  { name: 'Minh Khôi', avatar: 'dan' },
  { name: 'Thảo Vy', avatar: 'ran' },
];
