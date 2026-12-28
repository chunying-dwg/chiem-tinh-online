// 22 lá Ẩn Chính (Major Arcana) và cách ghép thành một lượt đọc ba lá: quá khứ, hiện tại, tương lai.
// tone: 'sáng' (thuận lợi) | 'trung' (trung tính) | 'trầm' (thử thách). Dùng để chọn lời kết.

export const CARDS = [
  { n: 'O', name: 'Kẻ Khờ', en: 'The Fool', tone: 'sáng',
    past: 'Bạn từng dám bước vào một con đường mới mà chẳng cần biết trước điểm đến.',
    present: 'Lúc này là khoảnh khắc của khởi đầu; trái tim bạn muốn tự do thử điều chưa từng làm.',
    future: 'Phía trước là một chuyến phiêu lưu mới, hãy giữ sự hồn nhiên nhưng đừng quên nhìn đường.',
    advice: 'Cứ bắt đầu, những bước đầu không cần hoàn hảo.' },
  { n: 'I', name: 'Nhà Ảo Thuật', en: 'The Magician', tone: 'sáng',
    past: 'Bạn đã từng tự tay biến một ý tưởng thành hiện thực bằng chính khả năng của mình.',
    present: 'Bạn đang có đủ công cụ trong tay; điều còn thiếu chỉ là quyết tâm bắt đầu.',
    future: 'Sắp tới, sự chủ động và khéo léo sẽ giúp bạn tạo ra kết quả rõ ràng.',
    advice: 'Hãy tin vào năng lực của mình và hành động có chủ đích.' },
  { n: 'II', name: 'Nữ Tư Tế', en: 'The High Priestess', tone: 'trung',
    past: 'Có những điều bạn từng cảm nhận được trước khi lý trí kịp hiểu.',
    present: 'Hãy chậm lại và lắng nghe trực giác; câu trả lời đang nằm trong sự tĩnh lặng.',
    future: 'Một bí mật hoặc một hiểu biết sâu sắc sẽ dần hé lộ với bạn.',
    advice: 'Dành cho mình vài phút yên lặng trước khi quyết định.' },
  { n: 'III', name: 'Hoàng Hậu', en: 'The Empress', tone: 'sáng',
    past: 'Bạn đã được nuôi dưỡng bởi một nguồn yêu thương hoặc một giai đoạn đủ đầy.',
    present: 'Đây là lúc chăm sóc bản thân và để mọi thứ lớn lên một cách tự nhiên.',
    future: 'Sự sung túc và những điều tươi đẹp đang nảy mầm, chờ ngày đơm hoa.',
    advice: 'Hãy dịu dàng với chính mình như với người mình thương.' },
  { n: 'IV', name: 'Hoàng Đế', en: 'The Emperor', tone: 'trung',
    past: 'Một nền tảng vững chắc, hay một người có trách nhiệm, đã định hình bạn.',
    present: 'Bạn cần đặt ra nguyên tắc rõ ràng và làm chủ tình hình của mình.',
    future: 'Sự kiên định sẽ mang lại cho bạn vị thế và sự ổn định lâu dài.',
    advice: 'Lập một kế hoạch cụ thể và giữ đúng nhịp.' },
  { n: 'V', name: 'Giáo Hoàng', en: 'The Hierophant', tone: 'trung',
    past: 'Bạn từng học được bài học quý từ một người thầy hoặc một truyền thống.',
    present: 'Lời khuyên của người đi trước lúc này đáng để bạn lắng nghe.',
    future: 'Bạn sẽ tìm thấy một cộng đồng hoặc một người dẫn đường phù hợp.',
    advice: 'Đừng ngại hỏi người có kinh nghiệm.' },
  { n: 'VI', name: 'Tình Nhân', en: 'The Lovers', tone: 'sáng',
    past: 'Một lựa chọn xuất phát từ trái tim đã đưa bạn đến vị trí hôm nay.',
    present: 'Bạn đang đứng trước một lựa chọn quan trọng; hãy chọn điều thật sự hợp với giá trị của mình.',
    future: 'Một mối kết nối hài hòa, chân thành đang đến gần.',
    advice: 'Chọn bằng cả trái tim lẫn sự tỉnh táo.' },
  { n: 'VII', name: 'Cỗ Xe', en: 'The Chariot', tone: 'sáng',
    past: 'Bạn từng vượt qua trở ngại nhờ ý chí không chịu lùi bước.',
    present: 'Hãy nắm chắc dây cương; khi bạn tập trung, mọi thứ sẽ đi đúng hướng.',
    future: 'Một bước tiến lớn và cảm giác chiến thắng đang chờ bạn.',
    advice: 'Giữ một mục tiêu và đi tới cùng.' },
  { n: 'VIII', name: 'Sức Mạnh', en: 'Strength', tone: 'sáng',
    past: 'Sự kiên nhẫn dịu dàng đã giúp bạn thuần hóa một nỗi sợ.',
    present: 'Sức mạnh thật sự của bạn lúc này là sự bình tĩnh, không phải sự gồng ép.',
    future: 'Bạn sẽ chứng minh mình bền bỉ hơn bất kỳ ai nghĩ.',
    advice: 'Mềm mỏng nhưng đừng buông tay.' },
  { n: 'IX', name: 'Ẩn Sĩ', en: 'The Hermit', tone: 'trung',
    past: 'Một khoảng thời gian một mình đã cho bạn nhiều chiêm nghiệm.',
    present: 'Hãy cho mình chút tĩnh lặng; ngọn đèn bên trong sẽ soi đường.',
    future: 'Bạn sẽ tìm thấy câu trả lời khi thôi tìm kiếm ở bên ngoài.',
    advice: 'Bớt ồn ào một chút để nghe rõ chính mình.' },
  { n: 'X', name: 'Bánh Xe Số Phận', en: 'Wheel of Fortune', tone: 'sáng',
    past: 'Một bước ngoặt bất ngờ đã xoay chuyển hướng đi của bạn.',
    present: 'Bánh xe đang quay; hãy sẵn sàng đón cơ hội khi nó đến.',
    future: 'Vận may đang chuyển mình theo hướng có lợi cho bạn.',
    advice: 'Linh hoạt, vì mọi thứ đang thay đổi nhanh.' },
  { n: 'XI', name: 'Công Lý', en: 'Justice', tone: 'trung',
    past: 'Những gì bạn gieo trước đây đã mang lại kết quả tương xứng.',
    present: 'Hãy nhìn sự việc thật khách quan và trung thực với chính mình.',
    future: 'Mọi việc sẽ được cân bằng; sự thật và lẽ phải sẽ lên tiếng.',
    advice: 'Cân nhắc kỹ cả hai phía trước khi kết luận.' },
  { n: 'XII', name: 'Người Treo Ngược', en: 'The Hanged Man', tone: 'trầm',
    past: 'Bạn từng phải chờ đợi, và chính khoảng lặng ấy đã đổi góc nhìn của bạn.',
    present: 'Đừng vội; nhìn vấn đề từ một phía khác sẽ mở ra lối thoát.',
    future: 'Một sự buông bỏ nhỏ sẽ đem lại cho bạn sự thông suốt lớn.',
    advice: 'Tạm dừng không phải là thua cuộc.' },
  { n: 'XIII', name: 'Cái Chết', en: 'Death', tone: 'trầm',
    past: 'Một chương cũ đã khép lại, và bạn đã lớn lên từ đó.',
    present: 'Lá này nói về sự chuyển hóa: điều gì đã hết thời, hãy để nó ra đi để chỗ trống dành cho điều mới.',
    future: 'Một sự chuyển mình sâu sắc sẽ làm mới cuộc sống của bạn.',
    advice: 'Buông điều cũ để đón điều mới.' },
  { n: 'XIV', name: 'Tiết Độ', en: 'Temperance', tone: 'sáng',
    past: 'Bạn đã học được cách dung hòa những điều tưởng như trái ngược.',
    present: 'Sự điều độ và kiên nhẫn đang chữa lành mọi thứ từng chút một.',
    future: 'Một giai đoạn hài hòa, êm dịu đang đến.',
    advice: 'Đi chậm mà đều, đừng cực đoan.' },
  { n: 'XV', name: 'Ác Quỷ', en: 'The Devil', tone: 'trầm',
    past: 'Có một ràng buộc hoặc thói quen cũ từng giữ chân bạn.',
    present: 'Hãy nhận ra điều đang trói buộc mình; sợi xích ấy lỏng hơn bạn nghĩ.',
    future: 'Bạn sẽ có cơ hội thoát khỏi một cám dỗ hay một mối ràng buộc không lành.',
    advice: 'Gọi tên điều đang níu chân mình, đó là bước đầu để tháo nó ra.' },
  { n: 'XVI', name: 'Tòa Tháp', en: 'The Tower', tone: 'trầm',
    past: 'Một biến cố bất ngờ từng làm lung lay mọi thứ, nhưng cũng làm bạn tỉnh thức.',
    present: 'Điều không vững chắc đang lộ ra; đừng sợ, đó là lúc xây lại cho đúng.',
    future: 'Một thay đổi đột ngột sẽ phá vỡ lối mòn và mở ra sự thật.',
    advice: 'Đón nhận thay đổi thay vì cố níu cái đã nứt vỡ.' },
  { n: 'XVII', name: 'Ngôi Sao', en: 'The Star', tone: 'sáng',
    past: 'Sau giông bão, bạn đã tìm lại được niềm tin.',
    present: 'Hy vọng đang soi sáng bạn; hãy tin vào điều tốt đẹp.',
    future: 'Ước nguyện của bạn có cơ hội thành hiện thực, như một vì sao dẫn lối.',
    advice: 'Giữ niềm tin và nuôi dưỡng ước mơ mỗi ngày.' },
  { n: 'XVIII', name: 'Mặt Trăng', en: 'The Moon', tone: 'trầm',
    past: 'Có những điều từng mơ hồ khiến bạn hoang mang.',
    present: 'Mọi thứ chưa rõ ràng; đừng để nỗi sợ dẫn dắt, hãy đi chậm và tin trực giác.',
    future: 'Màn sương sẽ tan dần, và bạn sẽ thấy rõ điều mình thật sự muốn.',
    advice: 'Kiểm chứng trước khi tin, nhưng đừng bỏ qua linh cảm.' },
  { n: 'XIX', name: 'Mặt Trời', en: 'The Sun', tone: 'sáng',
    past: 'Bạn từng có một giai đoạn rực rỡ, vui tươi, đáng nhớ.',
    present: 'Năng lượng tích cực đang bao quanh bạn; hãy tự tin tỏa sáng.',
    future: 'Thành công và niềm vui rõ ràng đang chờ phía trước.',
    advice: 'Chia sẻ niềm vui của bạn với người xung quanh.' },
  { n: 'XX', name: 'Phán Xét', en: 'Judgement', tone: 'sáng',
    past: 'Một sự thức tỉnh từng khiến bạn nhìn lại chính mình.',
    present: 'Có một tiếng gọi bên trong đang thôi thúc bạn thay đổi.',
    future: 'Bạn sẽ có cơ hội làm lại, mạnh mẽ và sáng suốt hơn.',
    advice: 'Tha thứ cho quá khứ và trả lời tiếng gọi của mình.' },
  { n: 'XXI', name: 'Thế Giới', en: 'The World', tone: 'sáng',
    past: 'Bạn đã hoàn thành một hành trình quan trọng.',
    present: 'Mọi mảnh ghép đang dần khớp lại; hãy trân trọng những gì đã đạt được.',
    future: 'Một cái kết viên mãn và một chân trời rộng mở đang đợi bạn.',
    advice: 'Ăn mừng điều đã xong rồi mới bước tiếp.' },
];

export const POSITIONS = [
  { key: 'past', label: 'Quá khứ', lead: 'Ở vị trí quá khứ' },
  { key: 'present', label: 'Hiện tại', lead: 'Ở hiện tại' },
  { key: 'future', label: 'Tương lai', lead: 'Về tương lai' },
];

export const LINES = {
  greet: 'Chào bạn, mình là Lam Nguyệt. Đêm nay các vì sao sáng lắm. Bạn hãy viết điều mình đang băn khoăn, rồi bấm Tráo bài nhé.',
  shuffle: 'Bạn hít một hơi thật sâu và nghĩ về câu hỏi của mình. Mình bắt đầu tráo bài đây.',
  pick: 'Xong rồi. Bạn hãy chọn ba lá bài khiến mình thấy cuốn hút nhất.',
  reveal: 'Cảm ơn bạn. Giờ mình lật bài nhé.',
  idle: [
    'Quả cầu hôm nay có vẻ rất muốn nói chuyện.',
    'Con mèo này ngủ cả ngày, nhưng nó nghe hết đấy.',
    'Khi nào sẵn sàng, bạn cứ bấm Tráo bài.',
  ],
};

// Dọn câu hỏi trước khi đọc to: gọn khoảng trắng, cắt độ dài, bỏ ký tự điều khiển.
export function cleanQuestion(q) {
  return String(q ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

export function composeReading(question, cardIds) {
  if (cardIds.length !== 3) throw new Error('Cần đúng ba lá bài');
  const cards = cardIds.map((id) => {
    const c = CARDS[id];
    if (!c) throw new Error(`Không có lá bài số ${id}`);
    return c;
  });
  const q = cleanQuestion(question);
  const intro = q
    ? `Bạn hỏi: “${q.replace(/[“”"]/g, '')}”. Ba lá bài đã trả lời bạn.`
    : 'Ba lá bài đã chọn bạn. Mình cùng xem chúng nói gì nhé.';
  const lines = cards.map((c, k) => ({ position: POSITIONS[k], card: c, text: `${POSITIONS[k].lead} là lá ${c.name}. ${c[POSITIONS[k].key]}` }));
  const light = cards.filter((c) => c.tone === 'sáng').length;
  const heavy = cards.filter((c) => c.tone === 'trầm').length;
  let mood;
  if (light >= 2 && heavy === 0) mood = 'Nhìn chung, dòng chảy đang rất thuận cho bạn.';
  else if (heavy >= 2) mood = 'Giai đoạn này có thử thách, nhưng mỗi thử thách đều đang dọn đường cho điều tốt hơn.';
  else mood = 'Có sáng có tối, và chính bạn là người giữ thăng bằng.';
  const outro = `${mood} Lời khuyên dành cho bạn: ${cards[1].advice.charAt(0).toLowerCase()}${cards[1].advice.slice(1)}`;
  return { intro, lines, outro };
}
