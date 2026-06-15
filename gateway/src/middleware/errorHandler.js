const errorHandler = (err, req, res, next) => {
    console.error('Error:', err.message)

    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            error: 'File too large',
            message: 'Photo must be under 10MB',
        })
    }

    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
            error: 'Unexpected file',
            message: 'Only one photo can be uploaded per report',
        })
    }

    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
        message: 'Something went wrong. Please try again.',
    })
}

module.exports = errorHandler