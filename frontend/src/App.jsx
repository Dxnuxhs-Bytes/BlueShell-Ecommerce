import { useEffect, useState } from 'react'
import './App.css'

const API = '/api'
const TOKEN_KEY = 'blueshell_access_token'

async function request(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && token) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event('blueshell:session-expired'))
    }
    throw new Error(data.message || 'Something went wrong. Please try again.')
  }
  return data
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0)
}

function ProductImage({ product }) {
  const [failed, setFailed] = useState(false)
  const image = product.images?.[0]

  if (!image || failed) {
    return (
      <div className="product-placeholder" aria-label="Product image unavailable">
        <span>BS</span>
      </div>
    )
  }

  return (
    <img
      className="product-image"
      src={image}
      alt={product.name}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

function App() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [productRetry, setProductRetry] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [categories, setCategories] = useState(['All'])
  const [activePage, setActivePage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [user, setUser] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [cart, setCart] = useState({ items: [] })
  const [cartOpen, setCartOpen] = useState(false)
  const [cartError, setCartError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    function handleSessionExpired() {
      setUser(null)
      setCart({ items: [] })
      setCartOpen(false)
      setCartError('')
      setNotice('Your session expired. Please sign in again.')
    }

    window.addEventListener('blueshell:session-expired', handleSessionExpired)
    return () => window.removeEventListener('blueshell:session-expired', handleSessionExpired)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function fetchProducts() {
      try {
        const params = new URLSearchParams({ page: String(activePage), limit: '12' })
        if (search.trim()) params.set('search', search.trim())
        if (category !== 'All') params.set('category', category)
        const data = await request(`/products?${params}`)
        if (!cancelled) {
          setProducts(data.products || [])
          setPagination(data.pagination || { total: 0, totalPages: 1 })
          setLoadError('')
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error.message)
          setProducts([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchProducts()
    return () => {
      cancelled = true
    }
  }, [activePage, category, search, productRetry])

  useEffect(() => {
    let cancelled = false

    async function fetchProfile() {
      if (!localStorage.getItem(TOKEN_KEY)) return
      try {
        const data = await request('/auth/profile')
        if (!cancelled) setUser(data.user)
      } catch {
        if (!cancelled) {
          setUser(null)
          setCart({ items: [] })
        }
      }
    }

    fetchProfile()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false

    async function fetchCart() {
      if (!localStorage.getItem(TOKEN_KEY)) return
      try {
        const data = await request('/cart')
        if (!cancelled) {
          setCart(data.cart || { items: [] })
          setCartError('')
        }
      } catch (error) {
        if (!cancelled) setCartError(error.message)
      }
    }

    fetchCart()
    return () => {
      cancelled = true
    }
  }, [user])

  useEffect(() => {
    let cancelled = false

    async function fetchCategories() {
      try {
        const data = await request('/products/categories')
        if (!cancelled) {
          const names = [...new Set((data.categories || []).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b))
          setCategories(['All', ...names])
        }
      } catch {
        if (!cancelled) setCategories(['All'])
      }
    }

    fetchCategories()
    return () => {
      cancelled = true
    }
  }, [])

  const cartItems = cart.items || []
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const cartTotal = cartItems.reduce((sum, item) => {
    const product = item.product
    return sum + (product ? (product.discountPrice || product.price) * item.quantity : 0)
  }, 0)

  function updateSearch(value) {
    setSearch(value)
    setActivePage(1)
  }

  function updateCategory(value) {
    setCategory(value)
    setActivePage(1)
  }

  function openAuth(mode = 'login') {
    setAuthMode(mode)
    setAuthError('')
    setAuthForm({ name: '', email: '', password: '' })
    setAuthOpen(true)
  }

  async function submitAuth(event) {
    event.preventDefault()
    setAuthBusy(true)
    setAuthError('')
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register'
      const payload = authMode === 'login'
        ? { email: authForm.email, password: authForm.password }
        : authForm

      const data = await request(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      if (authMode === 'register') {
        setNotice('Account created. Please sign in to continue.')
        setAuthMode('login')
        setAuthForm((current) => ({ ...current, password: '' }))
        return
      }

      localStorage.setItem(TOKEN_KEY, data.token)
      setUser(data.user)
      setAuthOpen(false)
      setNotice(`Welcome${data.user?.name ? `, ${data.user.name}` : ''}!`)
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthBusy(false)
    }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
    setCart({ items: [] })
    setCartOpen(false)
    setNotice('You have been signed out.')
  }

  async function addToCart(product) {
    if (!user) {
      openAuth('login')
      setNotice('Sign in to add items to your cart.')
      return
    }
    try {
      const data = await request('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId: product._id, quantity: 1 }),
      })
      setCart(data.cart)
      setCartError('')
      setNotice(`${product.name} added to your bag.`)
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function changeQuantity(productId, quantity) {
    try {
      const data = await request(`/cart/items/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      })
      setCart(data.cart)
      setCartError('')
    } catch (error) {
      setCartError(error.message)
    }
  }

  async function removeFromCart(productId) {
    try {
      const data = await request(`/cart/items/${productId}`, { method: 'DELETE' })
      setCart(data.cart)
      setCartError('')
    } catch (error) {
      setCartError(error.message)
    }
  }

  return (
    <div className="storefront">
      <div className="announcement">
        A LITTLE MORE JOY IN EVERYDAY LIVING <span>✦</span> DISCOVER BLUESHELL
      </div>

      <header className="site-header">
        <a className="wordmark" href="#home" aria-label="BlueShell home">
          blue<span>shell</span><i>®</i>
        </a>

        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#home">Home</a>
          <a href="#collection">Shop all</a>
          <a href="#collection" onClick={() => updateCategory('All')}>Collections</a>
          <a href="#story">Our story</a>
        </nav>

        <div className="header-actions">
          {user ? (
            <button className="text-action account-action" onClick={logout}>
              Hi, {user.name?.split(' ')[0] || 'there'} · Sign out
            </button>
          ) : (
            <button className="icon-action account-action" onClick={() => openAuth('login')} aria-label="Sign in">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.5-4 3-6 7-6s6.5 2 7 6" /></svg>
              <span>Account</span>
            </button>
          )}
          <button className="icon-action bag-action" onClick={() => user ? setCartOpen(true) : openAuth('login')} aria-label={`Shopping bag, ${cartCount} items`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>
            <span>Bag</span>
            <b>{cartCount}</b>
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="eyebrow"><span /> THE BLUESHELL EDIT</p>
            <h1>Find your<br /><em>everyday</em> kind<br />of wonderful.</h1>
            <p className="hero-description">
              Thoughtful finds, timeless essentials, and little things that make every day feel special.
            </p>
            <a className="primary-button" href="#collection">Explore the collection <span>↗</span></a>
            <div className="hero-note"><span>✳</span> Curated with care. Made for living.</div>
          </div>
          <div className="hero-art" aria-label="BlueShell collection">
            <div className="art-shape art-shape-one" />
            <div className="art-shape art-shape-two" />
            <div className="art-label">THE<br />GOOD<br />THINGS<br /><span>VOL. 01</span></div>
            <div className="art-orbit">BLUESHELL · EVERYDAY ELEVATED · </div>
            <div className="art-sun">✳</div>
          </div>
          <div className="hero-index"><span>01</span> / THE NEW EVERYDAY</div>
        </section>

        <section className="trust-strip" aria-label="Our values">
          <span>✳ Thoughtfully selected</span>
          <span>◇ Everyday essentials</span>
          <span>✳ A little joy, always</span>
          <span>◇ Shopping made simple</span>
        </section>

        <section className="collection-section" id="collection">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A GOOD PLACE TO START</p>
              <h2>Explore the <em>collection.</em></h2>
              <p className="section-subtitle">A considered collection of things worth keeping close.</p>
            </div>
            <span className="collection-count">{pagination.total} PRODUCTS</span>
          </div>

          <div className="collection-toolbar">
            <div className="category-list" aria-label="Filter by category">
              {categories.map((name) => (
                <button key={name} className={category === name ? 'category-chip active' : 'category-chip'} onClick={() => updateCategory(name)}>
                  {name}
                </button>
              ))}
            </div>
            <label className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
              <input value={search} onChange={(event) => updateSearch(event.target.value)} placeholder="Find something..." aria-label="Search products" />
            </label>
          </div>

          {loading ? (
            <div className="catalog-message"><span className="loader" /> Finding the good things...</div>
          ) : loadError ? (
            <div className="catalog-message error-message">
              <h3>We couldn't load the collection.</h3>
              <p>{loadError}</p>
              <button className="outline-button" onClick={() => setProductRetry((value) => value + 1)}>Try again</button>
            </div>
          ) : products.length === 0 ? (
            <div className="empty-catalog">
              <div className="empty-symbol">✳</div>
              <p className="eyebrow">A FRESH CANVAS</p>
              <h3>{search || category !== 'All' ? 'No matching finds just yet.' : 'Good things are on their way.'}</h3>
              <p>{search || category !== 'All' ? 'Try another search or explore all categories.' : 'Our collection is being prepared. Check back soon for thoughtfully selected products.'}</p>
              {(search || category !== 'All') && <button className="outline-button" onClick={() => { updateSearch(''); updateCategory('All') }}>View all products</button>}
            </div>
          ) : (
            <div className="product-grid">
              {products.map((product, index) => {
                const discounted = product.discountPrice && product.discountPrice < product.price
                return (
                  <article className="product-card" key={product._id}>
                    <div className="product-visual">
                      <ProductImage product={product} />
                      {product.isFeatured && <span className="product-tag">THE EDIT</span>}
                      {discounted && <span className="sale-tag">SPECIAL PRICE</span>}
                      <button className="quick-add" onClick={() => addToCart(product)}>Add to bag <span>＋</span></button>
                    </div>
                    <div className="product-meta">
                      <div><p className="product-category">{product.category}</p><h3>{product.name}</h3></div>
                      <div className="product-price">
                        {discounted && <del>{formatPrice(product.price)}</del>}
                        <strong>{formatPrice(discounted ? product.discountPrice : product.price)}</strong>
                      </div>
                    </div>
                    <p className="product-description">{product.description}</p>
                    <span className="product-number">BS / {String((activePage - 1) * 12 + index + 1).padStart(2, '0')}</span>
                  </article>
                )
              })}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button disabled={activePage <= 1} onClick={() => setActivePage((page) => page - 1)}>← Previous</button>
              <span>{activePage} / {pagination.totalPages}</span>
              <button disabled={activePage >= pagination.totalPages} onClick={() => setActivePage((page) => page + 1)}>Next →</button>
            </div>
          )}
        </section>

        <section className="story-section" id="story">
          <div className="story-mark">b<span>.</span></div>
          <div>
            <p className="eyebrow">A NOTE FROM BLUESHELL</p>
            <h2>Less noise.<br /><em>More meaning.</em></h2>
            <p>We believe the best things aren't always the loudest. They're the pieces you reach for, the details you notice, and the everyday moments that become something more.</p>
          </div>
          <span className="story-stamp">MADE FOR<br />EVERYDAY<br /><b>✳</b></span>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark footer-wordmark" href="#home">blue<span>shell</span><i>®</i></a>
        <p>Everyday, elevated. <span>✳</span></p>
        <div><a href="#collection">Shop</a><a href="#story">Our story</a><a href="mailto:hello@blueshell.example">Contact</a></div>
        <small>© {new Date().getFullYear()} BlueShell. Made for the everyday.</small>
      </footer>

      {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}

      {authOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false) }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Close">×</button>
            <p className="eyebrow">WELCOME TO BLUESHELL</p>
            <h2 id="auth-title">{authMode === 'login' ? 'Good to see you.' : 'Let’s get acquainted.'}</h2>
            <p className="auth-intro">{authMode === 'login' ? 'Sign in to pick up where you left off.' : 'Create an account and make room for good things.'}</p>
            <form onSubmit={submitAuth}>
              {authMode === 'register' && <label>Your name<input required minLength="2" maxLength="80" value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} autoComplete="name" /></label>}
              <label>Email address<input required type="email" maxLength="254" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} autoComplete="email" /></label>
              <label>Password<input required type="password" minLength="8" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} /></label>
              {authError && <p className="form-error" role="alert">{authError}</p>}
              <button className="primary-button form-submit" disabled={authBusy}>{authBusy ? 'Please wait...' : authMode === 'login' ? 'Sign in' : 'Create account'} <span>↗</span></button>
            </form>
            <p className="auth-switch">
              {authMode === 'login' ? 'New around here?' : 'Already have an account?'}
              <button onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError('') }}>
                {authMode === 'login' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </section>
        </div>
      )}

      {cartOpen && (
        <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false) }}>
          <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="drawer-heading"><div><p className="eyebrow">YOUR GOOD FINDS</p><h2 id="cart-title">Your bag <span>({cartCount})</span></h2></div><button className="modal-close" onClick={() => setCartOpen(false)} aria-label="Close bag">×</button></div>
            {cartError && <p className="form-error">{cartError}</p>}
            {cartItems.length === 0 ? (
              <div className="empty-bag"><span>✳</span><h3>Your bag is taking a little break.</h3><p>Find something lovely to bring home.</p><button className="primary-button" onClick={() => { setCartOpen(false); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }) }}>Explore the collection ↗</button></div>
            ) : (
              <>
                <div className="cart-items">
                  {cartItems.map((item) => {
                    const product = item.product
                    if (!product) return null
                    return (
                      <article className="cart-item" key={product._id}>
                        <div className="cart-thumb"><ProductImage product={product} /></div>
                        <div className="cart-item-info"><h3>{product.name}</h3><p>{formatPrice(product.discountPrice || product.price)}</p><div className="quantity-control"><button disabled={item.quantity <= 1} onClick={() => changeQuantity(product._id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button disabled={item.quantity >= Math.min(99, product.stock)} onClick={() => changeQuantity(product._id, item.quantity + 1)}>＋</button></div></div>
                        <button className="remove-item" onClick={() => removeFromCart(product._id)}>Remove</button>
                      </article>
                    )
                  })}
                </div>
                <div className="cart-summary"><div><span>Subtotal</span><strong>{formatPrice(cartTotal)}</strong></div><p>Shipping and any applicable charges are calculated separately.</p><button className="primary-button checkout-disabled" disabled title="Checkout is not available yet">Checkout unavailable <span>↗</span></button><small>Online checkout is not enabled yet.</small></div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}

export default App






