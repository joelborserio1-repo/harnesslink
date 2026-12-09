/* HarnessLink prototype runtime.
   Renders the <template id="view"> markup with {{holes}}, <sc-for> and <sc-if>,
   using the values returned by Component.renderVals(). setState() re-renders. */
(function () {
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  var app = null, root = null, tpl = null;

  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function interp(str, scope) {
    return str.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
  }
  function renderChildren(src, parent, scope) {
    for (var c = src.firstChild; c; c = c.nextSibling) renderNode(c, parent, scope);
  }
  function renderNode(node, parent, scope) {
    if (node.nodeType === 3) { parent.appendChild(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-for') {
      var m = WHOLE.exec(node.getAttribute('list') || '');
      var list = m ? lookup(m[1], scope) : null;
      var as = node.getAttribute('as') || 'item';
      (list || []).forEach(function (item, i) {
        var s = Object.create(scope); s[as] = item; s.$index = i;
        renderChildren(node.content || node, parent, s);
      });
      return;
    }
    if (tag === 'sc-if') {
      var mv = WHOLE.exec(node.getAttribute('value') || '');
      if (mv && lookup(mv[1], scope)) renderChildren(node.content || node, parent, scope);
      return;
    }
    var el = node.namespaceURI && node.namespaceURI !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(node.namespaceURI, node.localName)
      : document.createElement(tag);
    for (var i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], name = a.name, val = a.value;
      if (name.indexOf('hint-') === 0) continue;
      var w = WHOLE.exec(val);
      if (w) {
        var v = lookup(w[1], scope);
        if (/^on[a-z]+$/.test(name) && typeof v === 'function') { el.addEventListener(name.slice(2), v); continue; }
        if (v == null || v === false) continue;
        el.setAttribute(name, String(v));
      } else {
        el.setAttribute(name, HOLE.test(val) ? interp(val, scope) : val);
        HOLE.lastIndex = 0;
      }
    }
    renderChildren(node.content || node, el, scope);
    parent.appendChild(el);
  }
  function render() {
    var vals = app.renderVals() || {};
    var frag = document.createDocumentFragment();
    renderChildren(tpl.content, frag, vals);
    root.replaceChildren(frag);
  }
  window.DCLogic = function DCLogic(props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (u) {
    Object.assign(this.state, typeof u === 'function' ? u(this.state, this.props) : u);
    render();
  };
  window.DCLogic.prototype.forceUpdate = function () { render(); };
  window.mountView = function (Component) {
    tpl = document.getElementById('view');
    root = document.getElementById('root');
    app = new Component({});
    render();
    if (app.componentDidMount) app.componentDidMount();
  };
})();
