require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Razorpay = require('razorpay');

const app = express();
app.use(cors());
app.use(express.json());

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

app.get('/', (req, res) => {
  res.send('CrickPulse backend chal raha hai!');
});

app.get('/api/matches', async (req, res) => {
  try {
    const apiKey = process.env.CRIC_API_KEY;
    const response = await axios.get(`https://api.cricapi.com/v1/currentMatches?apikey=${apiKey}&offset=0`);
    const matches = response.data.data;
    res.json(matches);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: 'Data fetch nahi ho paya' });
  }
});

app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Ye email pehle se registered hai' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ name, email, password: hashedPassword });
    await newUser.save();
    res.status(201).json({ message: 'Signup successful!' });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: 'Signup fail ho gaya' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: 'Email ya password galat hai' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Email ya password galat hai' });
    }
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      message: 'Login successful!',
      token,
      user: {
        name: user.name,
        email: user.email,
        isSubscribed: user.isSubscribed
      }
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: 'Login fail ho gaya' });
  }
});

app.post('/api/create-order', async (req, res) => {
  try {
    const options = {
      amount: 9900,
      currency: 'INR',
      receipt: 'receipt_' + Date.now()
    };
    const order = await razorpay.orders.create(options);
    res.json(order);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: 'Order create nahi ho paya' });
  }
});

app.post('/api/verify-payment', async (req, res) => {
  try {
    const { email, razorpay_payment_id } = req.body;
    const user = await User.findOneAndUpdate(
      { email },
      { isSubscribed: true },
      { new: true }
    );
    res.json({ message: 'Payment verified, ab tum Premium ho!', user });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: 'Payment verify nahi hua' });
  }
});

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB se connect ho gaya!');
    app.listen(5000, () => {
      console.log('Server chal raha hai port 5000 pe');
    });
  })
  .catch((err) => {
    console.error('MongoDB connect nahi hua:', err.message);
  });