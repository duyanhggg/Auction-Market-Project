require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Bid = require('./models/Bid');
const { ensureDefaultCategories } = require('./controllers/categoryController');

const PASSWORD = 'Demo@123456';

const products = [
  {
    name: 'Máy ảnh film Canon AE-1 (1978)',
    description: 'Máy ảnh film cơ học huyền thoại, thân máy còn đẹp, kèm lens 50mm f/1.8. Đã kiểm tra đo sáng và tốc độ màn trập, hoạt động ổn định. Phù hợp cho người mới chơi film hoặc sưu tầm.',
    categorySlug: 'may-anh',
    startingPrice: 1800000,
    marketPrice: 3200000,
    bidStep: 100000,
    image: 'camera1.jpg',
  },
  {
    name: 'Đàn guitar acoustic Yamaha FG-180',
    description: 'Guitar acoustic Nhật Bản sản xuất thập niên 1970, âm thanh ấm và vang. Mặt gỗ nguyên khối, cần đàn thẳng, đã thay dây mới. Tặng kèm bao đàn.',
    categorySlug: 'nhac-cu',
    startingPrice: 1200000,
    marketPrice: 2500000,
    bidStep: 50000,
    image: 'guitar1.jpg',
  },
  {
    name: 'Đồng hồ cơ Seiko 5 SNK809',
    description: 'Đồng hồ cơ automatic, mặt số đen, dây vải NATO. Máy chạy chính xác, kính không xước, vỏ còn 95%. Đã bảo dưỡng năm 2025.',
    categorySlug: 'dong-ho',
    startingPrice: 900000,
    marketPrice: 1800000,
    bidStep: 50000,
    image: 'watch1.jpg',
  },
  {
    name: 'Xe đạp thể thao Giant ATX 2021',
    description: 'Xe đạp MTB khung nhôm size M, bộ đề Shimano 21 tốc độ, phanh đĩa cơ. Xe ít sử dụng, lốp còn gai, phù hợp đi học và tập thể thao.',
    categorySlug: 'xe-co',
    startingPrice: 2500000,
    marketPrice: 4500000,
    bidStep: 100000,
    image: 'bike1.jpg',
  },
  {
    name: 'Laptop Dell XPS 13 9370',
    description: 'Laptop ultrabook i5-8250U, RAM 8GB, SSD 256GB, màn hình 13.3 inch Full HD. Pin còn 80%, bàn phím và loa hoạt động tốt. Kèm sạc chính hãng.',
    categorySlug: 'dien-tu',
    startingPrice: 5500000,
    marketPrice: 9000000,
    bidStep: 200000,
    image: 'laptop1.jpg',
  },
  {
    name: 'Điện thoại iPhone 12 128GB',
    description: 'iPhone 12 quốc tế, pin 87%, ngoại hình đẹp, không trầy xước. Đã thay màn hình chính hãng, Face ID hoạt động bình thường. Kèm ốp và cáp sạc.',
    categorySlug: 'dien-tu',
    startingPrice: 4200000,
    marketPrice: 7000000,
    bidStep: 100000,
    image: 'phone1.jpg',
  },
  {
    name: 'Bộ sách văn học Việt Nam (12 cuốn)',
    description: 'Tuyển tập văn học Việt Nam gồm 12 cuốn bìa cứng, giấy còn trắng, không rách. Gồm các tác phẩm của Nam Cao, Nguyễn Du, Xuân Diệu và nhiều tác giả khác.',
    categorySlug: 'sach-van-phong',
    startingPrice: 250000,
    marketPrice: 600000,
    bidStep: 20000,
    image: 'book1.jpg',
  },
  {
    name: 'Ghế gỗ sồi Bắc Âu',
    description: 'Ghế ăn gỗ sồi tự nhiên phong cách Bắc Âu, đệm vải xám. Kích thước 45x50x80cm, chắc chắn, phù hợp phòng ăn hoặc quán cà phê.',
    categorySlug: 'noi-that',
    startingPrice: 450000,
    marketPrice: 900000,
    bidStep: 20000,
    image: 'chair1.jpg',
  },
  {
    name: 'Giày sneaker Nike Air Force 1 size 42',
    description: 'Giày sneaker trắng size 42, chính hãng, đã qua sử dụng nhưng còn 90%. Đế không bong, dây giày mới. Kèm hộp giày.',
    categorySlug: 'thoi-trang',
    startingPrice: 700000,
    marketPrice: 1500000,
    bidStep: 50000,
    image: 'sneaker1.jpg',
  },
  {
    name: 'Đèn bàn vintage phong cách Pháp',
    description: 'Đèn bàn kim loại đồng thau, chụp thủy tinh mờ, phong cách Pháp thập niên 1960. Đã đấu dây điện mới, hoạt động tốt, phù hợp trang trí bàn làm việc.',
    categorySlug: 'do-suu-tam',
    startingPrice: 350000,
    marketPrice: 800000,
    bidStep: 20000,
    image: 'lamp1.jpg',
  },
];

async function main() {
  await connectDB();
  await ensureDefaultCategories();

  const hash = await bcrypt.hash(PASSWORD, 10);

  const admin = await User.findOneAndUpdate(
    { username: 'admin_demo' },
    {
      fullName: 'Quản trị viên Demo',
      email: 'admin.demo@ptit.local',
      username: 'admin_demo',
      password: hash,
      isEmailVerified: true,
      role: 'admin',
      phone: '0901234567',
      address: 'Học viện Công nghệ Bưu chính Viễn thông, Hà Nội',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const seller = await User.findOneAndUpdate(
    { username: 'demo_seller' },
    {
      fullName: 'Nguyễn Văn Bán',
      email: 'seller.demo@ptit.local',
      username: 'demo_seller',
      password: hash,
      isEmailVerified: true,
      role: 'user',
      phone: '0912345678',
      address: 'Quận Cầu Giấy, Hà Nội',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const buyer = await User.findOneAndUpdate(
    { username: 'demo_user' },
    {
      fullName: 'Trần Thị Mua',
      email: 'buyer.demo@ptit.local',
      username: 'demo_user',
      password: hash,
      isEmailVerified: true,
      role: 'user',
      phone: '0987654321',
      address: 'Quận Đống Đa, Hà Nội',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const oldProducts = await Product.find({ sellerId: seller._id }).select('_id');
  await Bid.deleteMany({ productId: { $in: oldProducts.map((p) => p._id) } });
  await Product.deleteMany({ sellerId: seller._id });

  const now = Date.now();
  const created = [];
  for (let i = 0; i < products.length; i += 1) {
    const p = products[i];
    const category = await Category.findOne({ slug: p.categorySlug });
    const product = await Product.create({
      name: p.name,
      description: p.description,
      imageUrl: `/uploads/products/${p.image}`,
      categoryId: category ? category._id : null,
      startingPrice: p.startingPrice,
      currentPrice: p.startingPrice,
      marketPrice: p.marketPrice,
      bidStep: p.bidStep,
      endTime: new Date(now + (i + 1) * 6 * 60 * 60 * 1000),
      sellerId: seller._id,
      status: 'active',
    });
    created.push(product);
  }

  // Tạo vài lượt bid cho 3 sản phẩm đầu để trang chi tiết có dữ liệu.
  for (let i = 0; i < 3; i += 1) {
    const product = created[i];
    let price = product.startingPrice;
    const bidders = [buyer, admin, buyer];
    for (let j = 0; j < 3; j += 1) {
      price += product.bidStep;
      await Bid.create({
        productId: product._id,
        bidderId: bidders[j]._id,
        bidAmount: price,
        note: j === 0 ? 'Mức giá khởi điểm của mình' : '',
      });
    }
    product.currentPrice = price;
    await product.save();
  }

  console.log('Seed xong. Tài khoản demo:');
  console.log('  admin_demo / Demo@123456 (admin)');
  console.log('  demo_user  / Demo@123456 (user)');
  console.log('  demo_seller/ Demo@123456 (user)');
  console.log('Sản phẩm:', created.length);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
