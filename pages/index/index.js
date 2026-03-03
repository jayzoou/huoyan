// index.js
const defaultAvatarUrl = 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0'

Page({
  data: {
    motto: 'huoyan',
    userInfo: {
      avatarUrl: defaultAvatarUrl,
      nickName: '',
    },
    hasUserInfo: false,
    canIUseGetUserProfile: wx.canIUse('getUserProfile'),
    canIUseNicknameComp: wx.canIUse('input.type.nickname'),
    photo: '',
    btnPressed: false,
    isLoading: false,
    resultFull: '',
    resultDisplay: '',
    scrollTop: 0,
  },
  bindViewTap() {
    wx.navigateTo({
      url: '../logs/logs'
    })
  },
  onTakePhoto() {
    wx.chooseImage({
      count: 1,
      sizeType: ['original', 'compressed'],
      sourceType: ['camera'],
      success: (res) => {
        const tempFilePath = res.tempFilePaths[0]
        console.log('Photo taken:', res)
        this.setData({ photo: tempFilePath })
        this.setData({ isLoading: true })
        wx.uploadFile({
          url: 'http://localhost:3000/discern',
          // url: 'https://api.jayzou.me/discern',
          filePath: tempFilePath,
          name: 'file',
          success: (res) => {
            console.log('Upload success:', res)
            const raw = (res && res.data) ? JSON.parse(res.data) : ''

            if(!raw) {
              const errMsg = (raw && raw.error) ? raw.error : '未知错误'
              wx.showToast({ title: `识别失败: ${errMsg}`, icon: 'none' })
              return
            }

            try {
              // 逐行解析 SSE（与流式 reader 逻辑保持一致）
              let fullText = ''
              const lines = raw.split(/\r?\n/)
              for (const line of lines) {
                if (!line.startsWith('data:')) continue
                const jsonText = line.slice(5).trim()
                if (!jsonText) continue
                let obj
                try {
                  obj = JSON.parse(jsonText)
                } catch (e) {
                  continue
                }
                const delta = (obj && obj.result && obj.result.description) ? obj.result.description : ''
                if (delta) fullText += delta
                if (obj && obj.is_end) break
              }

              if (fullText && fullText.trim()) {
                this.startFlow(fullText)
              } else {
                this.setData({ resultFull: '无返回内容', resultDisplay: '无返回内容' })
              }
            } catch (e) {
              wx.showToast({ title: '返回数据解析失败', icon: 'none' })
              return
            }
            // stop loading once upload result processed
            this.setData({ isLoading: false })
          },
          fail: (err) => {
            console.error(err)
            wx.showToast({ title: '上传失败', icon: 'none' })
            this.setData({ isLoading: false })
          }
          ,
          complete: () => { this.setData({ isLoading: false }) }
        })
      },
      fail: (err) => {
        console.error('chooseImage failed', err)
      }
    })
  },
  onBtnPress() {
    this.setData({ btnPressed: true })
  },
  onBtnRelease() {
    const self = this
    setTimeout(() => { self.setData({ btnPressed: false }) }, 140)
  },
  onPost() {
    const payload = { text: this.data.resultFull || '' }
    wx.showLoading({ title: '发送中...' })
    wx.request({
      // url: 'https://huoyan-serve-fj5e8m3tz-jays-projects-e38cc018.vercel.app/posttest',
      url: 'https://api.jayzou.me/posttest',
      method: 'post',
      header: { 'content-type': 'application/json' },
      data: payload,
      success: (res) => {
        console.log('POST success', res)
        wx.showToast({ title: '发送成功', icon: 'success' })
      },
      fail: (err) => {
        console.error('POST failed', err)
        wx.showToast({ title: '发送失败-' + (err && err.errMsg ? err.errMsg : '未知错误'), icon: 'none' })
      },
      complete: () => {
        wx.hideLoading()
      }
    })
  },
  getUserProfile(e) {
    // 推荐使用wx.getUserProfile获取用户信息，开发者每次通过该接口获取用户个人信息均需用户确认，开发者妥善保管用户快速填写的头像昵称，避免重复弹窗
    wx.getUserProfile({
      desc: '展示用户信息', // 声明获取用户个人信息后的用途，后续会展示在弹窗中，请谨慎填写
      success: (res) => {
        console.log(res)
        this.setData({
          userInfo: res.userInfo,
          hasUserInfo: true
        })
      }
    })
  },
  startFlow(text) {
    if (this._flowTimer) {
      clearInterval(this._flowTimer)
      this._flowTimer = null
    }
    const fullText = text || ''
    // set resultFull immediately so wx:if keeps the view alive
    this.setData({ resultFull: fullText, resultDisplay: '', scrollTop: 0 })
    if (!fullText) return
    const self = this
    let i = 0
    const len = fullText.length
    const step = 4   // chars per tick
    const interval = 40 // ms
    this._flowTimer = setInterval(() => {
      i += step
      if (i >= len) {
        self.setData({ resultDisplay: fullText, scrollTop: 9999999 })
        clearInterval(self._flowTimer)
        self._flowTimer = null
      } else {
        self.setData({ resultDisplay: fullText.slice(0, i), scrollTop: 9999999 })
      }
    }, interval)
  }
})
