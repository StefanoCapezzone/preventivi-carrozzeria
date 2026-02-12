from flask import Blueprint, render_template

pages_bp = Blueprint('pages', __name__)


@pages_bp.route('/')
def preventivo():
    return render_template('preventivo.html', active_page='preventivo')


@pages_bp.route('/storico')
def storico():
    return render_template('storico.html', active_page='storico')
