require('dotenv').config();
require('./db/mongoose');

const express = require('express');
const cors = require('cors');
const path = require('path')

const app = express();
app.use(cors());

const bodyParser = require('body-parser');
app.use(bodyParser.json({ limit: '10mb' }));

const routeUser = require('./routes/user');
app.use('/api',routeUser);
app.use('/api/passkeys', require('./routes/passkey'))
const routeEvent = require('./routes/event');
app.use('/api', routeEvent);
const routeTask = require('./routes/task');
app.use('/api', routeTask);
const routeTeneuBlanche = require('./routes/teneuBlanche');
app.use('/api', routeTeneuBlanche);
const routeDocument = require('./routes/document');
app.use('/api', routeDocument);

app.use('/sunum', (req, res) => {
    res.sendStatus(404)
})

const publicPath = path.join(__dirname, '..', 'build')
app.use(express.static(publicPath))

app.get(/.*/, (req, res) => {

    const arr = req.path.split('/')
    const fileName = arr[arr.length-1]

    if (req.path.startsWith('/images')) {
        const filePath = path.join(__dirname, '..', 'images', fileName)
        res.sendFile(filePath)
    // } else if (req.path.startsWith('/apple-app-site-association')) {
    //     const indexPath = path.join(publicPath, 'apple-app-site-association')
    //     res.sendFile(indexPath)
    // } else if (req.path.startsWith('/.well-known/apple-app-site-association')) {
    //     const indexPath = path.join(publicPath, '.well-known/apple-app-site-association')
    //     res.sendFile(indexPath)
    } else {
        const indexPath = path.join(publicPath, 'index.html')
        res.sendFile(indexPath)
    }
})

app.listen(8080, () => {
    console.log('started');
});
